// 使用纯 Node.js Buffer 生成最简有效 PNG 图标（蓝色方块）
// 运行：node scripts/generate-icons.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function createPNG(size) {
  // PNG 使用 RGBA，蓝色 = (26, 115, 232, 255) 即 #1a73e8
  const r = 26, g = 115, b = 232, a = 255;

  // 构建原始图像数据（每行前有一个 filter byte = 0）
  const rawData = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const rowOffset = y * (size * 4 + 1);
    rawData[rowOffset] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      const px = rowOffset + 1 + x * 4;
      // 绘制一个简单的 "T" 字母（白色）在蓝色背景上
      const isT = isTLetter(x, y, size);
      rawData[px] = isT ? 255 : r;
      rawData[px + 1] = isT ? 255 : g;
      rawData[px + 2] = isT ? 255 : b;
      rawData[px + 3] = a;
    }
  }

  // zlib 压缩
  const compressed = zlib.deflateSync(rawData);

  // 构建 PNG 文件
  const chunks = [];

  // PNG Signature
  chunks.push(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);  // width
  ihdr.writeUInt32BE(size, 4);  // height
  ihdr[8] = 8;                   // bit depth
  ihdr[9] = 6;                   // color type: RGBA
  ihdr[10] = 0;                  // compression
  ihdr[11] = 0;                  // filter
  ihdr[12] = 0;                  // interlace
  chunks.push(createChunk('IHDR', ihdr));

  // IDAT chunk
  chunks.push(createChunk('IDAT', compressed));

  // IEND chunk
  chunks.push(createChunk('IEND', Buffer.alloc(0)));

  return Buffer.concat(chunks);
}

function isTLetter(x, y, size) {
  // 将坐标归一化到 0-1 范围
  const nx = x / size;
  const ny = y / size;

  // T 的横杠：y 在 0.2~0.35，x 在 0.15~0.85
  if (ny >= 0.2 && ny <= 0.35 && nx >= 0.15 && nx <= 0.85) return true;

  // T 的竖杠：y 在 0.35~0.8，x 在 0.38~0.62
  if (ny >= 0.35 && ny <= 0.8 && nx >= 0.38 && nx <= 0.62) return true;

  return false;
}

function createChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, 'ascii');
  const crcData = Buffer.concat([typeBuffer, data]);
  const crc = crc32(crcData);

  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc >>> 0, 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

// CRC32 实现
function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      if (crc & 1) {
        crc = (crc >>> 1) ^ 0xEDB88320;
      } else {
        crc = crc >>> 1;
      }
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

// 生成三个尺寸的图标
const iconsDir = path.join(__dirname, '..', 'icons');

const sizes = [16, 48, 128];
sizes.forEach(size => {
  const png = createPNG(size);
  const filePath = path.join(iconsDir, `icon${size}.png`);
  fs.writeFileSync(filePath, png);
  console.log(`Generated: ${filePath} (${png.length} bytes)`);
});

console.log('All icons generated successfully!');
