// What the Radeon 780M counted for one dispatch of 1024 workgroups, wave32, at 938 MHz, Mesa 26.3.3, 2026-12-27.
// Made with tests/jobs/*.json, see SOURCES.md.
export const COUNTED = {
  axpy: { Waves: 2048, "VALU Instructions": 6144, "SALU Instructions": 4096, "LDS Instructions": 0, "VMEM Load Instructions": 4096, "VMEM Store Instructions": 2048 },
  share: { Waves: 2048, "VALU Instructions": 22528, "SALU Instructions": 4096, "LDS Instructions": 6144, "VMEM Load Instructions": 2048, "VMEM Store Instructions": 2048 },
};
