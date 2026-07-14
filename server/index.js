const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { nanoid } = require('nanoid');
const { readOrders, addOrder, updateOrderStatus } = require('./store');

const PORT = process.env.PORT || 3000;
const MENU_FILE = path.join(__dirname, '..', 'data', 'menu.json');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

const ORDER_STATUSES = ['received', 'preparing', 'ready', 'completed'];

function loadMenu() {
  return JSON.parse(fs.readFileSync(MENU_FILE, 'utf-8'));
}

function findMenuItem(menu, id) {
  for (const category of menu) {
    const item = category.items.find((i) => i.id === id);
    if (item) return item;
  }
  return null;
}

app.get('/api/menu', (req, res) => {
  res.json(loadMenu());
});

app.get('/api/orders', (req, res) => {
  const orders = readOrders()
    .filter((o) => o.status !== 'completed')
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  res.json(orders);
});

app.post('/api/orders', (req, res) => {
  const { customerName, phone, orderType, tableNumber, address, notes, items } = req.body;

  if (!customerName || !customerName.trim()) {
    return res.status(400).json({ error: 'Customer name is required' });
  }
  if (!phone || !phone.trim()) {
    return res.status(400).json({ error: 'Phone number is required' });
  }
  if (!['dine-in', 'takeaway', 'delivery'].includes(orderType)) {
    return res.status(400).json({ error: 'Invalid order type' });
  }
  if (orderType === 'dine-in' && !tableNumber) {
    return res.status(400).json({ error: 'Table number is required for dine-in orders' });
  }
  if (orderType === 'delivery' && (!address || !address.trim())) {
    return res.status(400).json({ error: 'Delivery address is required' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  const menu = loadMenu();
  let total = 0;
  const orderItems = [];

  for (const line of items) {
    const menuItem = findMenuItem(menu, line.id);
    if (!menuItem) {
      return res.status(400).json({ error: `Unknown menu item: ${line.id}` });
    }
    const qty = Number(line.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      return res.status(400).json({ error: `Invalid quantity for ${menuItem.name}` });
    }
    const lineTotal = menuItem.price * qty;
    total += lineTotal;
    orderItems.push({
      id: menuItem.id,
      name: menuItem.name,
      price: menuItem.price,
      qty,
      lineTotal: Math.round(lineTotal * 100) / 100
    });
  }

  const order = {
    id: nanoid(8).toUpperCase(),
    customerName: customerName.trim(),
    phone: phone.trim(),
    orderType,
    tableNumber: orderType === 'dine-in' ? String(tableNumber).trim() : null,
    address: orderType === 'delivery' ? address.trim() : null,
    notes: (notes || '').trim(),
    items: orderItems,
    total: Math.round(total * 100) / 100,
    status: 'received',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  addOrder(order);
  io.to('kitchen').emit('new-order', order);

  res.status(201).json(order);
});

app.patch('/api/orders/:id/status', (req, res) => {
  const { status } = req.body;
  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const updated = updateOrderStatus(req.params.id, status);
  if (!updated) {
    return res.status(404).json({ error: 'Order not found' });
  }
  io.to('kitchen').emit('order-updated', updated);
  res.json(updated);
});

io.on('connection', (socket) => {
  socket.on('join-kitchen', () => {
    socket.join('kitchen');
  });
});

server.listen(PORT, () => {
  console.log(`Taste of India server running at http://localhost:${PORT}`);
  console.log(`Kitchen display at http://localhost:${PORT}/kitchen.html`);
});
