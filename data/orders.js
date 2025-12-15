export const orders = [
  {
    id: 'ORD-123456',
    userId: '1',
    items: [
      {
        game: {
          id: 1,
          title: "GTA VI",
          category: "Más vendidos",
          platform: "PS5",
          price: 59.99,
          description: "La última entrega de la famosa saga...",
          images: ["/img/game1.jpg"],
          rating: 5,
          reviews: [],
          stock: 50,
          isActive: true,
          sku: "GTA6-PS5-001",
          discount: 0,
          featured: true
        },
        quantity: 1,
        price: 59.99
      }
    ],
    subtotal: 59.99,
    shippingCost: 5.00,
    total: 64.99,
    shippingAddress: {
      fullName: "Juan Pérez",
      email: "juan@email.com",
      phone: "+51 987 654 321",
      address: "Av. Principal 123",
      city: "Lima",
      country: "Perú",
      zipCode: "15001"
    },
    paymentMethod: {
      type: 'credit-card',
      cardNumber: '**** **** **** 1234'
    },
    statusHistory: [
      {
        status: 'pending',
        timestamp: new Date().toISOString(),
        description: 'Pedido recibido'
      }
    ],
    currentStatus: 'confirmed',
    createdAt: new Date().toISOString(),
    estimatedDelivery: new Date(Date.now() + 604800000).toISOString().split('T')[0],
    trackingNumber: 'TRK-789456123'
  }
];
