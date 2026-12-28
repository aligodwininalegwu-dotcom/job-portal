// Netlify function: the whole Express app handles every /api/* request.
const serverless = require("serverless-http");
const app = require("../../backend/server");

const handle = serverless(app);

exports.handler = (event, context) => {
  // Keep the database connection from holding the function open.
  context.callbackWaitsForEmptyEventLoop = false;
  event.path = event.path.replace(/^\/\.netlify\/functions\/api/, "/api");
  return handle(event, context);
};
