# Taste of India — Online Ordering

A full-stack ordering website for an Indian restaurant. Customers browse the menu (Soups, Appetizers, Main Course, Desserts, Drinks), build a cart, and check out. Every order is pushed **live** to a Kitchen Display screen in real time.

## Features

- **Customer site** (`/`) — categorized menu, veg/non-veg indicators, cart drawer, dine-in/takeaway/delivery checkout, order confirmation with an order number.
- **Kitchen display** (`/kitchen.html`) — real-time board (New → Preparing → Ready) that receives each order the instant it's placed, with a sound alert, elapsed time per order, and one-click status updates.
- **Backend API** — Express + Socket.IO. Orders are validated server-side (menu items, prices, and totals are recalculated on the server, never trusted from the client) and persisted to a JSON file.

## Tech stack

- Node.js + Express (API + static file server)
- Socket.IO (real-time push from order → kitchen)
- Vanilla HTML/CSS/JS on the frontend (no build step required)
- JSON file storage (`data/menu.json`, `data/orders.json`) — no database setup needed to run locally

## Getting started

```bash
npm install
npm start
```

Then open:

- Customer site: http://localhost:3000
- Kitchen display: http://localhost:3000/kitchen.html

Open both in separate browser tabs/windows — place an order on the customer site and watch it appear instantly on the kitchen display.

## Project structure

```
taste-of-india/
├── data/
│   ├── menu.json        # menu items grouped by category
│   └── orders.json      # order storage (created/updated at runtime)
├── public/
│   ├── index.html/app.js/style.css     # customer ordering site
│   └── kitchen.html/kitchen.js/kitchen.css  # kitchen display
├── server/
│   ├── index.js         # Express app, API routes, Socket.IO
│   └── store.js         # order persistence helpers
└── package.json
```

## API

| Method | Route                      | Description                                  |
|--------|-----------------------------|-----------------------------------------------|
| GET    | `/api/menu`                 | Returns the full menu grouped by category     |
| GET    | `/api/orders`                | Returns all active (non-completed) orders    |
| POST   | `/api/orders`                | Places a new order, broadcasts it to the kitchen via `new-order` |
| PATCH  | `/api/orders/:id/status`     | Updates an order's status (`received` → `preparing` → `ready` → `completed`), broadcasts `order-updated` |

## Customizing the menu

Edit `data/menu.json` — each category has a `category` name and a list of `items` (`id`, `name`, `description`, `price`, `veg`, `spice`). Restart the server to pick up changes.

## Notes on production use

This project uses a JSON file for storage, which is fine for a demo or a single small location but isn't safe for concurrent writes at scale — swap `server/store.js` for a real database (e.g. Postgres/SQLite) before taking real payments or high order volume. There is no payment processing built in; orders are placed for the kitchen to prepare and are expected to be paid for in person or via a separate payment step you add.
