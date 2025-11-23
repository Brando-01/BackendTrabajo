# Backend minimal for PrimerEntregablePrograWeb

This is a minimal Express backend you can run locally and test with Postman.

Quick start

1. Open a terminal in this folder:

```cmd
cd C:\Users\BRANDON\Downloads\TRabajoWEB\Backend
```

2. Install dependencies:

```cmd
npm install
```

3. Start server:

```cmd
npm run start
```

Server will run on http://localhost:4000 by default.

Available endpoints

- GET  /           -> basic info
- GET  /health     -> health check
- GET  /api/games  -> list games
- GET  /api/games/:id -> get game by id
- POST /api/games  -> create a game (JSON body)
- GET  /api/orders -> list orders
- GET  /api/orders/:id -> get order by id
- POST /api/orders -> create an order (JSON body)

Testing with Postman

- Create a new request:
  - GET http://localhost:4000/api/games
- To create a game, send POST http://localhost:4000/api/games with JSON body, e.g.:
  {
    "title": "Bola de Hielo",
    "description": "Congela a los enemigos",
    "price": 7.5,
    "platform": "Elemental",
    "elements": ["Agua"]
  }

- To place an order, send POST http://localhost:4000/api/orders with body:
  {
    "userId": "guest-xyz",
    "items": [{ "game": { "id": 1, "title": "Bola de Fuego" }, "quantity": 1, "price": 9.99 }],
    "subtotal": 9.99,
    "shippingCost": 5,
    "total": 14.99
  }

Notes

- This backend stores data in local JSON files in `data/`. It's for development only.
- If you want HTTPS you'll need to run behind a reverse proxy with TLS or add certificate handling; for local Postman testing HTTP is fine.
