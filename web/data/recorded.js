// Made by server/build_recorded.py. Do not edit.
// Radeon 780M, 938 MHz, Mesa 26.3.3, 2026-12-23, see SOURCES.md
export const RECORDED = [
 {
  "title": {
   "en": "4-bit linear layer, 2048 → 8192",
   "zh": "4 位线性层，2048 → 8192"
  },
  "groups": "64 × 16 × 1",
  "count": 32,
  "matrix": 8388608,
  "cycles": 20925927,
  "waves": 8192,
  "valu": 64512000,
  "salu": 9232384,
  "lds": 53215232,
  "load": 3276800,
  "store": 131072,
  "valuBusy": 12.9,
  "read": 151883906,
  "write": 33751404,
  "hit": [
   83.7,
   31.5,
   61.7
  ]
 },
 {
  "title": {
   "en": "Softmax of the attention",
   "zh": "attention 的 softmax"
  },
  "groups": "1 × 2048 × 32",
  "count": 16,
  "matrix": 0,
  "cycles": 6649641,
  "waves": 65536,
  "valu": 16236544,
  "salu": 12171264,
  "lds": 0,
  "load": 882432,
  "store": 637184,
  "valuBusy": 25.9,
  "read": 190456884,
  "write": 268727902,
  "hit": [
   6.5,
   5.5,
   50.8
  ]
 },
 {
  "title": {
   "en": "Reshaping a tensor (view)",
   "zh": "改变张量的形状（view）"
  },
  "groups": "256 × 256 × 1",
  "count": 32,
  "matrix": 0,
  "cycles": 2224718,
  "waves": 65536,
  "valu": 22151168,
  "salu": 7143424,
  "lds": 0,
  "load": 262144,
  "store": 65536,
  "valuBusy": 96.5,
  "read": 33554868,
  "write": 33282612,
  "hit": [
   62.4,
   9.4,
   41.4
  ]
 },
 {
  "title": {
   "en": "Multiplying two tensors element by element",
   "zh": "两个张量逐个相乘"
  },
  "groups": "256 × 256 × 1",
  "count": 32,
  "matrix": 0,
  "cycles": 1253558,
  "waves": 65536,
  "valu": 1638400,
  "salu": 4325376,
  "lds": 0,
  "load": 131072,
  "store": 65536,
  "valuBusy": 10.2,
  "read": 67109590,
  "write": 33803764,
  "hit": [
   16.6,
   11.4,
   32.3
  ]
 }
];
