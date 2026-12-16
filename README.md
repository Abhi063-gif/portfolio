# Abhishek Mishra — Portfolio

Personal portfolio with a small admin panel for projects, skills, certificates, content, education and events.

## Run

```
npm install
node server.js
```

The site runs at http://localhost:5180 and the admin panel at http://localhost:5180/admin.

On first start the server copies `content.seed.json` into `data/db.json` and writes a random admin password to `data/admin-password.txt`. Set `ADMIN_PASSWORD` to choose your own. The `data/` and `uploads/` folders are not committed.

Built with Express, three.js, GSAP and Motion.
