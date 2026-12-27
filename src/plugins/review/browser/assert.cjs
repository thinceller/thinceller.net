// The part of Node's assert that textlint's rules call. Browsers have no such module.
function assert(value, message = 'Assertion failed') {
  if (!value) throw new Error(String(message));
}
assert.ok = assert;
assert.strictEqual = (actual, expected, message) =>
  assert(Object.is(actual, expected), message);
assert.fail = (message) => assert(false, message);

module.exports = assert;
