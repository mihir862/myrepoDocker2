const express = require('express');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const FLASK_URL = process.env.FLASK_URL || 'http://127.0.0.1:5000';

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/api/submit', async (req, res) => {
  try {
    const response = await axios.post(`${FLASK_URL}/submit`, req.body, { timeout: 5000 });
    res.status(response.status).json(response.data);
  } catch (error) {
    const status = error.response?.status || 502;
    res.status(status).json(error.response?.data || { error: 'Backend unavailable' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Frontend server listening on port ${PORT}`);
});
