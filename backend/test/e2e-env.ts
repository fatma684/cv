// Runs in every test worker before the app is imported: point Prisma at the throwaway test database.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTOMATION_API_KEY = 'e2e-automation-key-0123456789abcdef';
process.env.OPENAI_API_KEY = ''; // never call a real AI provider from tests
process.env.KONNECT_API_KEY = '';
process.env.NODE_ENV = 'test';
