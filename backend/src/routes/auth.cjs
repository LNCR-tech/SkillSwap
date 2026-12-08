module.exports = (app, api, controller, authenticate) => {
  app.get('/api/health', controller.health);
  app.post('/api/auth/register', controller.register);
  app.post('/api/auth/login', controller.login);
  api.use(authenticate);
  api.get('/auth/me', controller.me);
};
