const path = require('path');
const express = require('express');

const app = express();
const port = process.env.PORT || 3001;
const publicDir = path.join(__dirname, 'public');

app.use(express.static(publicDir));

app.get('/Contact.css', (req, res) => {
  res.sendFile(path.join(publicDir, 'styles', 'Contact.css'));
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Static server is running on http://localhost:${port}`);
  });
}

module.exports = app;
