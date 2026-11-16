/**
 * src/api/mockData.js
 * Mock users for development. Passwords here are plain-text ONLY for local
 * dev mocking — the real backend stores bcrypt hashes, never plain text.
 * This file must NOT be shipped to production.
 */

export const mockUsers = [
  {
    id: 1,
    name: 'Alice Member',
    email: 'alice@example.com',
    password: 'member123',
    role: 'member',
  },
  {
    id: 2,
    name: 'Carlos Coach',
    email: 'carlos@example.com',
    password: 'coach123',
    role: 'coach',
  },
  {
    id: 3,
    name: 'Admin Sam',
    email: 'admin@example.com',
    password: 'admin123',
    role: 'admin',
  },
];
