// api.js: talks to the back end (app.py).
// Owner: Uchenna (back end)
//
// Three calls, matching the three routes: save, list, clear.

const URL = '/api/results';

async function request(method, body) {
  const options = { method };
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(URL, options);
  } catch {
    throw new Error('The KeyWord server is not running. Start it with "python app.py".');
  }

  if (!response.ok) {
    let message = `The server answered with error ${response.status}.`;
    try {
      const data = await response.json();
      if (data.error) message = data.error;
    } catch {
      // The reply was not JSON; keep the general message.
    }
    throw new Error(message);
  }
  return response.json();
}

export const listResults = () => request('GET');
export const saveResult = (result) => request('POST', result);
export const clearResults = () => request('DELETE');
