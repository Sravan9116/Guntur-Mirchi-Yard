const path = require('path');
const express = require('express');

const app = express();
const port = process.env.PORT || 3001;
const publicDir = path.join(__dirname, 'public');

app.get('/public/index.html', (req, res) => {
  res.redirect('/index.html');
});

app.use('/public', express.static(publicDir));
app.use(express.static(publicDir));

app.get(['/', '/index.html'], (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get(['/Contact.css', '/public/Contact.css'], (req, res) => {
  res.sendFile(path.join(publicDir, 'styles', 'Contact.css'));
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Static server is running on http://localhost:${port}`);
  });
}

module.exports = app;
