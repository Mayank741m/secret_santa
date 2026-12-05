// Vercel serverless entry: every /api/* request lands here.
const { handle } = require('../lib/santa');
module.exports = (req, res) => handle(req, res);
