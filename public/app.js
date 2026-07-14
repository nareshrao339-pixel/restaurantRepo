(function () {
  let menu = [];
  const cart = new Map(); // id -> { item, qty }

  const menuContainer = document.getElementById('menu-container');
  const categoryNav = document.getElementById('category-nav');
  const cartPanel = document.getElementById('cart-panel');
  const cartBackdrop = document.getElementById('cart-backdrop');
  const cartItemsEl = document.getElementById('cart-items');
  const cartTotalEl = document.getElementById('cart-total');
  const cartCountEl = document.getElementById('cart-count');
  const checkoutBtn = document.getElementById('checkout-btn');
  const checkoutModal = document.getElementById('checkout-modal');
  const checkoutForm = document.getElementById('checkout-form');
  const checkoutError = document.getElementById('checkout-error');
  const modalTotalEl = document.getElementById('modal-total');
  const confirmationModal = document.getElementById('confirmation-modal');
  const orderTypeSelect = document.getElementById('order-type');
  const tableField = document.getElementById('table-field');
  const addressField = document.getElementById('address-field');

  function money(n) {
    return '$' + n.toFixed(2);
  }

  function slugify(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }

  async function loadMenu() {
    try {
      const res = await fetch('/api/menu');
      menu = await res.json();
      renderNav();
      renderMenu();
    } catch (err) {
      menuContainer.innerHTML = '<p class="loading">Could not load the menu. Please refresh.</p>';
    }
  }

  function renderNav() {
    categoryNav.innerHTML = '';
    menu.forEach((cat, idx) => {
      const btn = document.createElement('button');
      btn.textContent = cat.category;
      btn.dataset.target = slugify(cat.category);
      if (idx === 0) btn.classList.add('active');
      btn.addEventListener('click', () => {
        document.getElementById(slugify(cat.category)).scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      categoryNav.appendChild(btn);
    });
  }

  function renderMenu() {
    menuContainer.innerHTML = '';
    menu.forEach((cat) => {
      const block = document.createElement('section');
      block.className = 'category-block';
      block.id = slugify(cat.category);

      const h2 = document.createElement('h2');
      h2.textContent = cat.category;
      block.appendChild(h2);

      cat.items.forEach((item) => {
        block.appendChild(renderMenuItem(item));
      });

      menuContainer.appendChild(block);
    });

    // highlight nav on scroll
    const sections = menu.map((cat) => document.getElementById(slugify(cat.category)));
    window.addEventListener('scroll', () => {
      let currentId = sections[0] && sections[0].id;
      for (const sec of sections) {
        if (sec.getBoundingClientRect().top - 140 <= 0) currentId = sec.id;
      }
      [...categoryNav.children].forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.target === currentId);
      });
    });
  }

  function renderMenuItem(item) {
    const row = document.createElement('div');
    row.className = 'menu-item';
    row.innerHTML = `
      <div class="menu-item-info">
        <h3><span class="${item.veg ? 'veg-dot' : 'nonveg-dot'}"></span>${item.name}</h3>
        <p>${item.description}</p>
        <span class="price">${money(item.price)}</span>
      </div>
    `;

    const controls = document.createElement('div');
    controls.className = 'qty-controls';
    controls.appendChild(buildControls(item));
    row.appendChild(controls);
    return row;
  }

  function buildControls(item) {
    const wrap = document.createElement('div');

    function render() {
      wrap.innerHTML = '';
      const entry = cart.get(item.id);
      if (!entry) {
        const btn = document.createElement('button');
        btn.className = 'add-btn';
        btn.textContent = 'Add';
        btn.addEventListener('click', () => {
          cart.set(item.id, { item, qty: 1 });
          render();
          renderCart();
        });
        wrap.appendChild(btn);
        return;
      }

      const minus = document.createElement('button');
      minus.textContent = '−';
      minus.addEventListener('click', () => {
        entry.qty -= 1;
        if (entry.qty <= 0) cart.delete(item.id);
        render();
        renderCart();
      });

      const qty = document.createElement('span');
      qty.className = 'qty-value';
      qty.textContent = entry.qty;

      const plus = document.createElement('button');
      plus.textContent = '+';
      plus.addEventListener('click', () => {
        entry.qty += 1;
        render();
        renderCart();
      });

      wrap.append(minus, qty, plus);
    }

    render();
    wrap.dataset.itemId = item.id;
    wrap._render = render;
    return wrap;
  }

  function cartTotal() {
    let total = 0;
    cart.forEach(({ item, qty }) => (total += item.price * qty));
    return total;
  }

  function cartCount() {
    let count = 0;
    cart.forEach(({ qty }) => (count += qty));
    return count;
  }

  function renderCart() {
    cartItemsEl.innerHTML = '';
    if (cart.size === 0) {
      cartItemsEl.innerHTML = '<p class="empty-cart">Your cart is empty.<br />Add some delicious items!</p>';
    } else {
      cart.forEach(({ item, qty }) => {
        const line = document.createElement('div');
        line.className = 'cart-line';
        line.innerHTML = `
          <div>
            <div class="name">${item.name}</div>
            <div class="meta">${qty} &times; ${money(item.price)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span>${money(item.price * qty)}</span>
            <button class="remove" aria-label="Remove">Remove</button>
          </div>
        `;
        line.querySelector('.remove').addEventListener('click', () => {
          cart.delete(item.id);
          renderCart();
          refreshQtyControlsFor(item.id);
        });
        cartItemsEl.appendChild(line);
      });
    }
    const total = cartTotal();
    cartTotalEl.textContent = money(total);
    modalTotalEl.textContent = money(total);
    cartCountEl.textContent = cartCount();
    checkoutBtn.disabled = cart.size === 0;
  }

  function refreshQtyControlsFor(itemId) {
    const wrap = menuContainer.querySelector(`[data-item-id="${itemId}"]`);
    if (wrap && wrap._render) wrap._render();
  }

  // Cart panel open/close
  document.getElementById('cart-toggle').addEventListener('click', () => {
    cartPanel.classList.add('open');
    cartBackdrop.classList.add('show');
  });
  function closeCart() {
    cartPanel.classList.remove('open');
    cartBackdrop.classList.remove('show');
  }
  document.getElementById('cart-close').addEventListener('click', closeCart);
  cartBackdrop.addEventListener('click', closeCart);

  // Checkout modal
  checkoutBtn.addEventListener('click', () => {
    if (cart.size === 0) return;
    checkoutError.textContent = '';
    checkoutModal.classList.add('open');
  });
  document.getElementById('checkout-close').addEventListener('click', () => {
    checkoutModal.classList.remove('open');
  });

  orderTypeSelect.addEventListener('change', () => {
    const type = orderTypeSelect.value;
    tableField.classList.toggle('hidden', type !== 'dine-in');
    addressField.classList.toggle('hidden', type !== 'delivery');
  });

  checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    checkoutError.textContent = '';
    const fd = new FormData(checkoutForm);
    const payload = {
      customerName: fd.get('customerName'),
      phone: fd.get('phone'),
      orderType: fd.get('orderType'),
      tableNumber: fd.get('tableNumber'),
      address: fd.get('address'),
      notes: fd.get('notes'),
      items: [...cart.values()].map(({ item, qty }) => ({ id: item.id, qty }))
    };

    const submitBtn = checkoutForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Placing order…';

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Something went wrong');
      }

      cart.clear();
      renderCart();
      menu.forEach((cat) => cat.items.forEach((item) => refreshQtyControlsFor(item.id)));

      checkoutModal.classList.remove('open');
      closeCart();
      checkoutForm.reset();
      orderTypeSelect.dispatchEvent(new Event('change'));

      document.getElementById('confirm-order-id').textContent = '#' + data.id;
      document.getElementById('confirm-details').textContent =
        `Thanks ${data.customerName}! Your order total is ${money(data.total)}. The kitchen has received it and is getting started.`;
      confirmationModal.classList.add('open');
    } catch (err) {
      checkoutError.textContent = err.message;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Place Order';
    }
  });

  document.getElementById('confirm-close').addEventListener('click', () => {
    confirmationModal.classList.remove('open');
  });

  loadMenu();
})();
