/* Robot eraldi lõimes, et redaktor ei hanguks. */
importScripts('../vendor/matter.min.js', 'sling-engine.js', 'sling-robot.js');
self.onmessage = function (e) {
  var level = e.data.level;
  try {
    var res = SlingRobot.check(level, { onProgress: function (d, t) { self.postMessage({ type: 'progress', done: d, total: t }); } });
    self.postMessage({ type: 'done', res: res });
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err && err.message || err) });
  }
};
