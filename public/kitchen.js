(function () {
  const socket = io();
  const orders = new Map();
  const connStatus = document.getElementById('conn-status');

  const columns = {
    received: document.getElementById('col-received'),
    preparing: document.getElementById('col-preparing'),
    ready: document.getElementById('col-ready')
  };
  const counts = {
    received: document.getElementById('count-received'),
    preparing: document.getElementById('count-preparing'),
    ready: document.getElementById('count-ready')
  };

  const NEXT_STATUS = { received: 'preparing', preparing: 'ready' };
  const ADVANCE_LABEL = { received: 'Start Preparing', preparing: 'Mark Ready' };

  function playChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (e) {
      /* audio not available */
    }
  }

  function orderTypeLabel(order) {
    if (order.orderType === 'dine-in') return `Dine-in · Table ${order.tableNumber}`;
    if (order.orderType === 'delivery') return `Delivery · ${order.address}`;
    return 'Takeaway';
  }

  function elapsedText(createdAt) {
    const mins = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000));
    return mins === 0 ? 'just now' : `${mins} min ago`;
  }

  function renderCard(order) {
    const card = document.createElement('div');
    card.className = 'order-card';
    card.dataset.status = order.status;
    card.dataset.id = order.id;

    const itemsHtml = order.items.map((i) => `<li>${i.qty} &times; ${i.name}</li>`).join('');
    const notesHtml = order.notes ? `<div class="notes">Note: ${order.notes}</div>` : '';

    let actionsHtml = '';
    if (order.status === 'received' || order.status === 'preparing') {
      actionsHtml = `<button class="btn-advance">${ADVANCE_LABEL[order.status]}</button>`;
    }
    if (order.status === 'ready') {
      actionsHtml += `<button class="btn-complete">Complete</button>`;
    }

    card.innerHTML = `
      <div class="top-row">
        <span class="order-id">#${order.id}</span>
        <span class="elapsed" data-created="${order.createdAt}">${elapsedText(order.createdAt)}</span>
      </div>
      <div class="order-meta"><strong>${order.customerName}</strong> · ${order.phone}<br/>${orderTypeLabel(order)}</div>
      <ul>${itemsHtml}</ul>
      ${notesHtml}
      <div class="actions">${actionsHtml}</div>
    `;

    const advanceBtn = card.querySelector('.btn-advance');
    if (advanceBtn) {
      advanceBtn.addEventListener('click', () => updateStatus(order.id, NEXT_STATUS[order.status]));
    }
    const completeBtn = card.querySelector('.btn-complete');
    if (completeBtn) {
      completeBtn.addEventListener('click', () => updateStatus(order.id, 'completed'));
    }

    return card;
  }

  async function updateStatus(id, status) {
    try {
      await fetch(`/api/orders/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
    } catch (e) {
      alert('Could not update order status. Check your connection.');
    }
  }

  function renderBoard() {
    ['received', 'preparing', 'ready'].forEach((status) => {
      columns[status].innerHTML = '';
    });

    const grouped = { received: [], preparing: [], ready: [] };
    orders.forEach((order) => {
      if (grouped[order.status]) grouped[order.status].push(order);
    });

    Object.keys(grouped).forEach((status) => {
      grouped[status].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      counts[status].textContent = grouped[status].length;
      if (grouped[status].length === 0) {
        columns[status].innerHTML = '<p class="empty-col">No orders</p>';
      } else {
        grouped[status].forEach((order) => columns[status].appendChild(renderCard(order)));
      }
    });
  }

  function upsertOrder(order, { chime } = {}) {
    if (order.status === 'completed') {
      orders.delete(order.id);
    } else {
      orders.set(order.id, order);
    }
    renderBoard();
    if (chime) playChime();
  }

  async function loadInitialOrders() {
    const res = await fetch('/api/orders');
    const list = await res.json();
    list.forEach((order) => orders.set(order.id, order));
    renderBoard();
  }

  socket.on('connect', () => {
    connStatus.textContent = 'Live';
    connStatus.className = 'conn-status online';
    socket.emit('join-kitchen');
  });
  socket.on('disconnect', () => {
    connStatus.textContent = 'Reconnecting…';
    connStatus.className = 'conn-status offline';
  });
  socket.on('new-order', (order) => upsertOrder(order, { chime: true }));
  socket.on('order-updated', (order) => upsertOrder(order));

  setInterval(() => {
    document.querySelectorAll('.elapsed').forEach((el) => {
      el.textContent = elapsedText(el.dataset.created);
    });
  }, 30000);

  loadInitialOrders();
})();
