// Preloaded with --import: any connection off this machine throws and is written down, even if the command swallows the error.
import net from 'node:net';
import fs from 'node:fs';

const orig = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...a) {
  const o = Array.isArray(a[0]) ? a[0][0] : typeof a[0] === 'object' ? a[0] : { port: a[0], host: a[1] };
  if (!o.path && o.host && !['localhost', '127.0.0.1', '::1'].includes(o.host)) {
    if (process.env.BLOCK_LOG) fs.appendFileSync(process.env.BLOCK_LOG, o.host + '\n');
    throw new Error('BLOCKED_SOCKET ' + o.host);
  }
  return orig.apply(this, a);
};
