// Made by server/build_examples.py. Do not edit.
export const EXAMPLES = {
 "axpy": {
  "32": {
   "glsl": "#version 460\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer X { float x[]; };\nlayout(binding = 1) buffer Y { float y[]; };\nlayout(push_constant) uniform Params { float a; };\n\nvoid main() {\n  uint i = gl_GlobalInvocationID.x;\n  y[i] = a * x[i] + y[i];\n}\n",
   "lanes": 32,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_GlobalInvocationID %20 %26 %33\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %_runtimearr_float ArrayStride 4\n               OpMemberDecorate %_struct_18 0 Offset 0\n               OpDecorate %_struct_18 Block\n               OpDecorate %20 DescriptorSet 0\n               OpDecorate %20 Binding 1\n               OpMemberDecorate %_struct_24 0 Offset 0\n               OpDecorate %_struct_24 Block\n               OpDecorate %_runtimearr_float_0 ArrayStride 4\n               OpMemberDecorate %_struct_31 0 NonWritable\n               OpMemberDecorate %_struct_31 0 Offset 0\n               OpDecorate %_struct_31 Block\n               OpDecorate %33 DescriptorSet 0\n               OpDecorate %33 Binding 0\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n      %float = OpTypeFloat 32\n%_runtimearr_float = OpTypeRuntimeArray %float\n %_struct_18 = OpTypeStruct %_runtimearr_float\n%_ptr_StorageBuffer__struct_18 = OpTypePointer StorageBuffer %_struct_18\n         %20 = OpVariable %_ptr_StorageBuffer__struct_18 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n %_struct_24 = OpTypeStruct %float\n%_ptr_PushConstant__struct_24 = OpTypePointer PushConstant %_struct_24\n         %26 = OpVariable %_ptr_PushConstant__struct_24 PushConstant\n%_ptr_PushConstant_float = OpTypePointer PushConstant %float\n%_runtimearr_float_0 = OpTypeRuntimeArray %float\n %_struct_31 = OpTypeStruct %_runtimearr_float_0\n%_ptr_StorageBuffer__struct_31 = OpTypePointer StorageBuffer %_struct_31\n         %33 = OpVariable %_ptr_StorageBuffer__struct_31 StorageBuffer\n%_ptr_StorageBuffer_float = OpTypePointer StorageBuffer %float\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %28 = OpAccessChain %_ptr_PushConstant_float %26 %int_0\n         %29 = OpLoad %float %28\n         %36 = OpAccessChain %_ptr_StorageBuffer_float %33 %int_0 %15\n         %37 = OpLoad %float %36\n         %40 = OpAccessChain %_ptr_StorageBuffer_float %20 %int_0 %15\n         %41 = OpLoad %float %40\n         %42 = OpExtInst %float %1 Fma %29 %37 %41\n               OpStore %40 %42\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b256 s[8:15], s[2:3], null\n\tv_lshl_add_u32 v0, s4, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v0, 2, v0\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_load_b32 v1, v0, s[8:11], 0 offen\n\tbuffer_load_b32 v2, v0, s[12:15], 0 offen\n\ts_waitcnt vmcnt(0)\n\tv_fmac_f32_e32 v2, s0, v1\n\tbuffer_store_b32 v2, v0, s[12:15], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 16,
    "lds": 0,
    "scratch": 0,
    "instructions": 15,
    "code": 80,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "x",
     "type": "float"
    },
    {
     "binding": 1,
     "name": "y",
     "type": "float"
    }
   ],
   "push": [
    {
     "name": "a",
     "type": "float"
    }
   ],
   "matrix": false,
   "loops": false
  },
  "64": {
   "glsl": "#version 460\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer X { float x[]; };\nlayout(binding = 1) buffer Y { float y[]; };\nlayout(push_constant) uniform Params { float a; };\n\nvoid main() {\n  uint i = gl_GlobalInvocationID.x;\n  y[i] = a * x[i] + y[i];\n}\n",
   "lanes": 64,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_GlobalInvocationID %20 %26 %33\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %_runtimearr_float ArrayStride 4\n               OpMemberDecorate %_struct_18 0 Offset 0\n               OpDecorate %_struct_18 Block\n               OpDecorate %20 DescriptorSet 0\n               OpDecorate %20 Binding 1\n               OpMemberDecorate %_struct_24 0 Offset 0\n               OpDecorate %_struct_24 Block\n               OpDecorate %_runtimearr_float_0 ArrayStride 4\n               OpMemberDecorate %_struct_31 0 NonWritable\n               OpMemberDecorate %_struct_31 0 Offset 0\n               OpDecorate %_struct_31 Block\n               OpDecorate %33 DescriptorSet 0\n               OpDecorate %33 Binding 0\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n      %float = OpTypeFloat 32\n%_runtimearr_float = OpTypeRuntimeArray %float\n %_struct_18 = OpTypeStruct %_runtimearr_float\n%_ptr_StorageBuffer__struct_18 = OpTypePointer StorageBuffer %_struct_18\n         %20 = OpVariable %_ptr_StorageBuffer__struct_18 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n %_struct_24 = OpTypeStruct %float\n%_ptr_PushConstant__struct_24 = OpTypePointer PushConstant %_struct_24\n         %26 = OpVariable %_ptr_PushConstant__struct_24 PushConstant\n%_ptr_PushConstant_float = OpTypePointer PushConstant %float\n%_runtimearr_float_0 = OpTypeRuntimeArray %float\n %_struct_31 = OpTypeStruct %_runtimearr_float_0\n%_ptr_StorageBuffer__struct_31 = OpTypePointer StorageBuffer %_struct_31\n         %33 = OpVariable %_ptr_StorageBuffer__struct_31 StorageBuffer\n%_ptr_StorageBuffer_float = OpTypePointer StorageBuffer %float\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %28 = OpAccessChain %_ptr_PushConstant_float %26 %int_0\n         %29 = OpLoad %float %28\n         %36 = OpAccessChain %_ptr_StorageBuffer_float %33 %int_0 %15\n         %37 = OpLoad %float %36\n         %40 = OpAccessChain %_ptr_StorageBuffer_float %20 %int_0 %15\n         %41 = OpLoad %float %40\n         %42 = OpExtInst %float %1 Fma %29 %37 %41\n               OpStore %40 %42\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b256 s[8:15], s[2:3], null\n\tv_lshl_add_u32 v0, s4, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v0, 2, v0\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_load_b32 v1, v0, s[8:11], 0 offen\n\tbuffer_load_b32 v2, v0, s[12:15], 0 offen\n\ts_waitcnt vmcnt(0)\n\tv_fmac_f32_e32 v2, s0, v1\n\tbuffer_store_b32 v2, v0, s[12:15], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 8,
    "lds": 0,
    "scratch": 0,
    "instructions": 15,
    "code": 80,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "x",
     "type": "float"
    },
    {
     "binding": 1,
     "name": "y",
     "type": "float"
    }
   ],
   "push": [
    {
     "name": "a",
     "type": "float"
    }
   ],
   "matrix": false,
   "loops": false
  }
 },
 "branch": {
  "32": {
   "glsl": "#version 460\n#extension GL_EXT_control_flow_attributes : require\n// 一个波次里，有的线程走 if，有的走 else\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer X { float x[]; };\nlayout(binding = 1) buffer Y { float y[]; };\n\nvoid main() {\n  uint i = gl_GlobalInvocationID.x;\n  float v = x[i];\n  [[branch]] if (v > 1.0) {\n    y[i] = sqrt(v) * sin(v);\n  } else {\n    y[i + 1024] = v * v + 1.0;\n  }\n}\n",
   "lanes": 32,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_GlobalInvocationID %22 %38\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %_runtimearr_float ArrayStride 4\n               OpMemberDecorate %_struct_20 0 NonWritable\n               OpMemberDecorate %_struct_20 0 Offset 0\n               OpDecorate %_struct_20 Block\n               OpDecorate %22 DescriptorSet 0\n               OpDecorate %22 Binding 0\n               OpDecorate %_runtimearr_float_0 ArrayStride 4\n               OpMemberDecorate %_struct_36 0 Offset 0\n               OpDecorate %_struct_36 Block\n               OpDecorate %38 DescriptorSet 0\n               OpDecorate %38 Binding 1\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n      %float = OpTypeFloat 32\n%_runtimearr_float = OpTypeRuntimeArray %float\n %_struct_20 = OpTypeStruct %_runtimearr_float\n%_ptr_StorageBuffer__struct_20 = OpTypePointer StorageBuffer %_struct_20\n         %22 = OpVariable %_ptr_StorageBuffer__struct_20 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n%_ptr_StorageBuffer_float = OpTypePointer StorageBuffer %float\n    %float_1 = OpConstant %float 1\n       %bool = OpTypeBool\n%_runtimearr_float_0 = OpTypeRuntimeArray %float\n %_struct_36 = OpTypeStruct %_runtimearr_float_0\n%_ptr_StorageBuffer__struct_36 = OpTypePointer StorageBuffer %_struct_36\n         %38 = OpVariable %_ptr_StorageBuffer__struct_36 StorageBuffer\n  %uint_1024 = OpConstant %uint 1024\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %27 = OpAccessChain %_ptr_StorageBuffer_float %22 %int_0 %15\n         %28 = OpLoad %float %27\n         %32 = OpFOrdGreaterThan %bool %28 %float_1\n               OpSelectionMerge %34 DontFlatten\n               OpBranchConditional %32 %33 %46\n         %33 = OpLabel\n         %41 = OpExtInst %float %1 Sqrt %28\n         %43 = OpExtInst %float %1 Sin %28\n         %44 = OpFMul %float %41 %43\n         %45 = OpAccessChain %_ptr_StorageBuffer_float %38 %int_0 %15\n               OpStore %45 %44\n               OpBranch %34\n         %46 = OpLabel\n         %49 = OpIAdd %uint %15 %uint_1024\n         %53 = OpExtInst %float %1 Fma %28 %28 %float_1\n         %54 = OpAccessChain %_ptr_StorageBuffer_float %38 %int_0 %49\n               OpStore %54 %53\n               OpBranch %34\n         %34 = OpLabel\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b128 s[4:7], s[2:3], null\n\tv_lshl_add_u32 v0, s0, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v0, 2, v0\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_load_b32 v1, v0, s[4:7], 0 offen\n\ts_waitcnt vmcnt(0)\n\tv_cmpx_lt_f32_e32 1.0, v1\n\ts_cbranch_execz BB3\nBB1:\n\ts_load_b128 s[4:7], s[2:3], 0x10\n\tv_mul_f32_e32 v2, 0.15915494, v1\n\tv_sqrt_f32_e32 v1, v1\n\tv_sin_f32_e32 v2, v2\n\ts_waitcnt_depctr 0xfff\n\tv_mul_f32_e32 v1, v1, v2\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_store_b32 v1, v0, s[4:7], 0 offen\nBB3:\n\ts_and_not1_b32 exec_lo, -1, exec_lo\n\ts_cbranch_execz BB6\nBB4:\n\ts_load_b128 s[0:3], s[2:3], 0x10\n\tv_fmaak_f32 v1, v1, v1, 0x3f800000\n\tv_add_nc_u32_e32 v0, 0x1000, v0\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_store_b32 v1, v0, s[0:3], 0 offen\nBB6:\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 16,
    "lds": 0,
    "scratch": 0,
    "instructions": 29,
    "code": 152,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "x",
     "type": "float"
    },
    {
     "binding": 1,
     "name": "y",
     "type": "float"
    }
   ],
   "push": [],
   "matrix": false,
   "loops": false
  },
  "64": {
   "glsl": "#version 460\n#extension GL_EXT_control_flow_attributes : require\n// 一个波次里，有的线程走 if，有的走 else\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer X { float x[]; };\nlayout(binding = 1) buffer Y { float y[]; };\n\nvoid main() {\n  uint i = gl_GlobalInvocationID.x;\n  float v = x[i];\n  [[branch]] if (v > 1.0) {\n    y[i] = sqrt(v) * sin(v);\n  } else {\n    y[i + 1024] = v * v + 1.0;\n  }\n}\n",
   "lanes": 64,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_GlobalInvocationID %22 %38\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %_runtimearr_float ArrayStride 4\n               OpMemberDecorate %_struct_20 0 NonWritable\n               OpMemberDecorate %_struct_20 0 Offset 0\n               OpDecorate %_struct_20 Block\n               OpDecorate %22 DescriptorSet 0\n               OpDecorate %22 Binding 0\n               OpDecorate %_runtimearr_float_0 ArrayStride 4\n               OpMemberDecorate %_struct_36 0 Offset 0\n               OpDecorate %_struct_36 Block\n               OpDecorate %38 DescriptorSet 0\n               OpDecorate %38 Binding 1\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n      %float = OpTypeFloat 32\n%_runtimearr_float = OpTypeRuntimeArray %float\n %_struct_20 = OpTypeStruct %_runtimearr_float\n%_ptr_StorageBuffer__struct_20 = OpTypePointer StorageBuffer %_struct_20\n         %22 = OpVariable %_ptr_StorageBuffer__struct_20 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n%_ptr_StorageBuffer_float = OpTypePointer StorageBuffer %float\n    %float_1 = OpConstant %float 1\n       %bool = OpTypeBool\n%_runtimearr_float_0 = OpTypeRuntimeArray %float\n %_struct_36 = OpTypeStruct %_runtimearr_float_0\n%_ptr_StorageBuffer__struct_36 = OpTypePointer StorageBuffer %_struct_36\n         %38 = OpVariable %_ptr_StorageBuffer__struct_36 StorageBuffer\n  %uint_1024 = OpConstant %uint 1024\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %27 = OpAccessChain %_ptr_StorageBuffer_float %22 %int_0 %15\n         %28 = OpLoad %float %27\n         %32 = OpFOrdGreaterThan %bool %28 %float_1\n               OpSelectionMerge %34 DontFlatten\n               OpBranchConditional %32 %33 %46\n         %33 = OpLabel\n         %41 = OpExtInst %float %1 Sqrt %28\n         %43 = OpExtInst %float %1 Sin %28\n         %44 = OpFMul %float %41 %43\n         %45 = OpAccessChain %_ptr_StorageBuffer_float %38 %int_0 %15\n               OpStore %45 %44\n               OpBranch %34\n         %46 = OpLabel\n         %49 = OpIAdd %uint %15 %uint_1024\n         %53 = OpExtInst %float %1 Fma %28 %28 %float_1\n         %54 = OpAccessChain %_ptr_StorageBuffer_float %38 %int_0 %49\n               OpStore %54 %53\n               OpBranch %34\n         %34 = OpLabel\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b128 s[4:7], s[2:3], null\n\tv_lshl_add_u32 v0, s0, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v0, 2, v0\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_load_b32 v1, v0, s[4:7], 0 offen\n\ts_waitcnt vmcnt(0)\n\tv_cmpx_lt_f32_e32 1.0, v1\n\ts_cbranch_execz BB3\nBB1:\n\ts_load_b128 s[4:7], s[2:3], 0x10\n\tv_mul_f32_e32 v2, 0.15915494, v1\n\tv_sqrt_f32_e32 v1, v1\n\tv_sin_f32_e32 v2, v2\n\ts_waitcnt_depctr 0xfff\n\tv_mul_f32_e32 v1, v1, v2\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_store_b32 v1, v0, s[4:7], 0 offen\nBB3:\n\ts_and_not1_b64 exec, -1, exec\n\ts_cbranch_execz BB6\nBB4:\n\ts_load_b128 s[0:3], s[2:3], 0x10\n\tv_fma_f32 v1, v1, v1, 1.0\n\tv_add_nc_u32_e32 v0, 0x1000, v0\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_store_b32 v1, v0, s[0:3], 0 offen\nBB6:\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 8,
    "lds": 0,
    "scratch": 0,
    "instructions": 29,
    "code": 152,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "x",
     "type": "float"
    },
    {
     "binding": 1,
     "name": "y",
     "type": "float"
    }
   ],
   "push": [],
   "matrix": false,
   "loops": false
  }
 },
 "chase": {
  "32": {
   "glsl": "#version 460\n// 下一次读哪里，要等上一次读回来才知道\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer Next { uint next[]; };\nlayout(binding = 1) writeonly buffer Out { uint result[]; };\n\nvoid main() {\n  uint i = gl_GlobalInvocationID.x;\n  uint at = next[i];\n  at = next[at];\n  at = next[at];\n  at = next[at];\n  result[i] = at;\n}\n",
   "lanes": 32,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_GlobalInvocationID %20 %39\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %_runtimearr_uint ArrayStride 4\n               OpMemberDecorate %_struct_18 0 NonWritable\n               OpMemberDecorate %_struct_18 0 Offset 0\n               OpDecorate %_struct_18 Block\n               OpDecorate %20 DescriptorSet 0\n               OpDecorate %20 Binding 0\n               OpDecorate %_runtimearr_uint_0 ArrayStride 4\n               OpMemberDecorate %_struct_37 0 NonReadable\n               OpMemberDecorate %_struct_37 0 Offset 0\n               OpDecorate %_struct_37 Block\n               OpDecorate %39 DescriptorSet 0\n               OpDecorate %39 Binding 1\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n%_runtimearr_uint = OpTypeRuntimeArray %uint\n %_struct_18 = OpTypeStruct %_runtimearr_uint\n%_ptr_StorageBuffer__struct_18 = OpTypePointer StorageBuffer %_struct_18\n         %20 = OpVariable %_ptr_StorageBuffer__struct_18 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n%_ptr_StorageBuffer_uint = OpTypePointer StorageBuffer %uint\n%_runtimearr_uint_0 = OpTypeRuntimeArray %uint\n %_struct_37 = OpTypeStruct %_runtimearr_uint_0\n%_ptr_StorageBuffer__struct_37 = OpTypePointer StorageBuffer %_struct_37\n         %39 = OpVariable %_ptr_StorageBuffer__struct_37 StorageBuffer\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %25 = OpAccessChain %_ptr_StorageBuffer_uint %20 %int_0 %15\n         %26 = OpLoad %uint %25\n         %28 = OpAccessChain %_ptr_StorageBuffer_uint %20 %int_0 %26\n         %29 = OpLoad %uint %28\n         %31 = OpAccessChain %_ptr_StorageBuffer_uint %20 %int_0 %29\n         %32 = OpLoad %uint %31\n         %34 = OpAccessChain %_ptr_StorageBuffer_uint %20 %int_0 %32\n         %35 = OpLoad %uint %34\n         %42 = OpAccessChain %_ptr_StorageBuffer_uint %39 %int_0 %15\n               OpStore %42 %35\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b256 s[8:15], s[2:3], null\n\tv_lshl_add_u32 v0, s0, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v0, 2, v0\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_load_b32 v1, v0, s[8:11], 0 offen\n\ts_waitcnt vmcnt(0)\n\tv_lshlrev_b32_e32 v1, 2, v1\n\tbuffer_load_b32 v1, v1, s[8:11], 0 offen\n\ts_waitcnt vmcnt(0)\n\tv_lshlrev_b32_e32 v1, 2, v1\n\tbuffer_load_b32 v1, v1, s[8:11], 0 offen\n\ts_waitcnt vmcnt(0)\n\tv_lshlrev_b32_e32 v1, 2, v1\n\tbuffer_load_b32 v1, v1, s[8:11], 0 offen\n\ts_waitcnt vmcnt(0)\n\tbuffer_store_b32 v1, v0, s[12:15], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 16,
    "lds": 0,
    "scratch": 0,
    "instructions": 22,
    "code": 116,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "next",
     "type": "uint"
    },
    {
     "binding": 1,
     "name": "result",
     "type": "uint"
    }
   ],
   "push": [],
   "matrix": false,
   "loops": false
  },
  "64": {
   "glsl": "#version 460\n// 下一次读哪里，要等上一次读回来才知道\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer Next { uint next[]; };\nlayout(binding = 1) writeonly buffer Out { uint result[]; };\n\nvoid main() {\n  uint i = gl_GlobalInvocationID.x;\n  uint at = next[i];\n  at = next[at];\n  at = next[at];\n  at = next[at];\n  result[i] = at;\n}\n",
   "lanes": 64,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_GlobalInvocationID %20 %39\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %_runtimearr_uint ArrayStride 4\n               OpMemberDecorate %_struct_18 0 NonWritable\n               OpMemberDecorate %_struct_18 0 Offset 0\n               OpDecorate %_struct_18 Block\n               OpDecorate %20 DescriptorSet 0\n               OpDecorate %20 Binding 0\n               OpDecorate %_runtimearr_uint_0 ArrayStride 4\n               OpMemberDecorate %_struct_37 0 NonReadable\n               OpMemberDecorate %_struct_37 0 Offset 0\n               OpDecorate %_struct_37 Block\n               OpDecorate %39 DescriptorSet 0\n               OpDecorate %39 Binding 1\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n%_runtimearr_uint = OpTypeRuntimeArray %uint\n %_struct_18 = OpTypeStruct %_runtimearr_uint\n%_ptr_StorageBuffer__struct_18 = OpTypePointer StorageBuffer %_struct_18\n         %20 = OpVariable %_ptr_StorageBuffer__struct_18 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n%_ptr_StorageBuffer_uint = OpTypePointer StorageBuffer %uint\n%_runtimearr_uint_0 = OpTypeRuntimeArray %uint\n %_struct_37 = OpTypeStruct %_runtimearr_uint_0\n%_ptr_StorageBuffer__struct_37 = OpTypePointer StorageBuffer %_struct_37\n         %39 = OpVariable %_ptr_StorageBuffer__struct_37 StorageBuffer\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %25 = OpAccessChain %_ptr_StorageBuffer_uint %20 %int_0 %15\n         %26 = OpLoad %uint %25\n         %28 = OpAccessChain %_ptr_StorageBuffer_uint %20 %int_0 %26\n         %29 = OpLoad %uint %28\n         %31 = OpAccessChain %_ptr_StorageBuffer_uint %20 %int_0 %29\n         %32 = OpLoad %uint %31\n         %34 = OpAccessChain %_ptr_StorageBuffer_uint %20 %int_0 %32\n         %35 = OpLoad %uint %34\n         %42 = OpAccessChain %_ptr_StorageBuffer_uint %39 %int_0 %15\n               OpStore %42 %35\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b256 s[8:15], s[2:3], null\n\tv_lshl_add_u32 v0, s0, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v0, 2, v0\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_load_b32 v1, v0, s[8:11], 0 offen\n\ts_waitcnt vmcnt(0)\n\tv_lshlrev_b32_e32 v1, 2, v1\n\tbuffer_load_b32 v1, v1, s[8:11], 0 offen\n\ts_waitcnt vmcnt(0)\n\tv_lshlrev_b32_e32 v1, 2, v1\n\tbuffer_load_b32 v1, v1, s[8:11], 0 offen\n\ts_waitcnt vmcnt(0)\n\tv_lshlrev_b32_e32 v1, 2, v1\n\tbuffer_load_b32 v1, v1, s[8:11], 0 offen\n\ts_waitcnt vmcnt(0)\n\tbuffer_store_b32 v1, v0, s[12:15], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 8,
    "lds": 0,
    "scratch": 0,
    "instructions": 22,
    "code": 116,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "next",
     "type": "uint"
    },
    {
     "binding": 1,
     "name": "result",
     "type": "uint"
    }
   ],
   "push": [],
   "matrix": false,
   "loops": false
  }
 },
 "matmul": {
  "32": {
   "glsl": "#version 460\n#extension GL_KHR_cooperative_matrix : require\n#extension GL_KHR_memory_scope_semantics : require\n#extension GL_EXT_shader_explicit_arithmetic_types_float16 : require\nlayout(local_size_x = 32) in;\nlayout(binding = 0) readonly buffer A { uvec4 a[]; };\nlayout(binding = 1) readonly buffer B { uvec4 b[]; };\nlayout(binding = 2) writeonly buffer C { float c[]; };\n\n#define MAT(T, use) coopmat<T, gl_ScopeSubgroup, 16, 16, use>\nvoid main() {\n  uint group = gl_WorkGroupID.x;\n  MAT(float16_t, gl_MatrixUseA) x;\n  MAT(float16_t, gl_MatrixUseB) y;\n  coopMatLoad(x, a, group * 32, 2, gl_CooperativeMatrixLayoutRowMajor);\n  coopMatLoad(y, b, group * 32, 2, gl_CooperativeMatrixLayoutColumnMajor);\n  MAT(float, gl_MatrixUseAccumulator) z = coopMatMulAdd(x, y, MAT(float, gl_MatrixUseAccumulator)(0.0));\n  coopMatStore(z, c, group * 256, 16, gl_CooperativeMatrixLayoutRowMajor);\n}\n",
   "lanes": 32,
   "spirv": "               OpCapability Shader\n               OpCapability Float16\n               OpCapability VulkanMemoryModel\n               OpCapability CooperativeMatrixKHR\n               OpExtension \"SPV_KHR_cooperative_matrix\"\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical Vulkan\n               OpEntryPoint GLCompute %4 \"main\" %gl_WorkGroupID %26 %47 %70\n               OpExecutionMode %4 LocalSize 32 1 1\n               OpDecorate %gl_WorkGroupID BuiltIn WorkgroupId\n               OpDecorate %_runtimearr_v4uint ArrayStride 16\n               OpMemberDecorate %_struct_24 0 NonWritable\n               OpMemberDecorate %_struct_24 0 Offset 0\n               OpDecorate %_struct_24 Block\n               OpDecorate %26 DescriptorSet 0\n               OpDecorate %26 Binding 0\n               OpDecorate %_runtimearr_v4uint_0 ArrayStride 16\n               OpMemberDecorate %_struct_45 0 NonWritable\n               OpMemberDecorate %_struct_45 0 Offset 0\n               OpDecorate %_struct_45 Block\n               OpDecorate %47 DescriptorSet 0\n               OpDecorate %47 Binding 1\n               OpDecorate %_runtimearr_float ArrayStride 4\n               OpMemberDecorate %_struct_68 0 NonReadable\n               OpMemberDecorate %_struct_68 0 Offset 0\n               OpDecorate %_struct_68 Block\n               OpDecorate %70 DescriptorSet 0\n               OpDecorate %70 Binding 2\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n%_ptr_Function_uint = OpTypePointer Function %uint\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_WorkGroupID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n       %half = OpTypeFloat 16\n     %uint_3 = OpConstant %uint 3\n    %uint_16 = OpConstant %uint 16\n         %19 = OpTypeCooperativeMatrixKHR %half %uint_3 %uint_16 %uint_16 %uint_0\n%_ptr_Function_19 = OpTypePointer Function %19\n     %v4uint = OpTypeVector %uint 4\n%_runtimearr_v4uint = OpTypeRuntimeArray %v4uint\n %_struct_24 = OpTypeStruct %_runtimearr_v4uint\n%_ptr_StorageBuffer__struct_24 = OpTypePointer StorageBuffer %_struct_24\n         %26 = OpVariable %_ptr_StorageBuffer__struct_24 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n    %uint_32 = OpConstant %uint 32\n%_ptr_StorageBuffer_v4uint = OpTypePointer StorageBuffer %v4uint\n     %uint_2 = OpConstant %uint 2\n     %uint_1 = OpConstant %uint 1\n         %41 = OpTypeCooperativeMatrixKHR %half %uint_3 %uint_16 %uint_16 %uint_1\n%_ptr_Function_41 = OpTypePointer Function %41\n%_runtimearr_v4uint_0 = OpTypeRuntimeArray %v4uint\n %_struct_45 = OpTypeStruct %_runtimearr_v4uint_0\n%_ptr_StorageBuffer__struct_45 = OpTypePointer StorageBuffer %_struct_45\n         %47 = OpVariable %_ptr_StorageBuffer__struct_45 StorageBuffer\n      %int_1 = OpConstant %int 1\n      %float = OpTypeFloat 32\n         %58 = OpTypeCooperativeMatrixKHR %float %uint_3 %uint_16 %uint_16 %uint_2\n%_ptr_Function_58 = OpTypePointer Function %58\n    %float_0 = OpConstant %float 0\n         %64 = OpConstantComposite %58 %float_0\n%_runtimearr_float = OpTypeRuntimeArray %float\n %_struct_68 = OpTypeStruct %_runtimearr_float\n%_ptr_StorageBuffer__struct_68 = OpTypePointer StorageBuffer %_struct_68\n         %70 = OpVariable %_ptr_StorageBuffer__struct_68 StorageBuffer\n   %uint_256 = OpConstant %uint 256\n%_ptr_StorageBuffer_float = OpTypePointer StorageBuffer %float\n         %78 = OpConstantComposite %v3uint %uint_32 %uint_1 %uint_1\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n          %8 = OpVariable %_ptr_Function_uint Function\n         %21 = OpVariable %_ptr_Function_19 Function\n         %38 = OpVariable %_ptr_Function_19 Function\n         %43 = OpVariable %_ptr_Function_41 Function\n         %55 = OpVariable %_ptr_Function_41 Function\n         %60 = OpVariable %_ptr_Function_58 Function\n         %14 = OpAccessChain %_ptr_Input_uint %gl_WorkGroupID %uint_0\n         %15 = OpLoad %uint %14\n               OpStore %8 %15\n         %31 = OpIMul %uint %15 %uint_32\n         %33 = OpAccessChain %_ptr_StorageBuffer_v4uint %26 %int_0 %31\n         %37 = OpCooperativeMatrixLoadKHR %19 %33 %int_0 %uint_2 None\n               OpStore %21 %37\n         %39 = OpLoad %19 %21\n               OpStore %38 %39\n         %50 = OpAccessChain %_ptr_StorageBuffer_v4uint %47 %int_0 %31\n         %54 = OpCooperativeMatrixLoadKHR %41 %50 %int_1 %uint_2 None\n               OpStore %43 %54\n         %56 = OpLoad %41 %43\n               OpStore %55 %56\n         %61 = OpLoad %19 %38\n         %62 = OpLoad %41 %55\n         %65 = OpCooperativeMatrixMulAddKHR %58 %61 %62 %64\n               OpStore %60 %65\n         %66 = OpLoad %58 %60\n         %73 = OpIMul %uint %15 %uint_256\n         %75 = OpAccessChain %_ptr_StorageBuffer_float %70 %int_0 %73\n               OpCooperativeMatrixStoreKHR %75 %66 %int_0 %uint_16 None\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_clause 0x1\n\ts_load_b256 s[8:15], s[2:3], null\n\ts_load_b128 s[4:7], s[2:3], 0x20\n\tv_mbcnt_lo_u32_b32 v0, -1, 0\n\ts_delay_alu instid0(VALU_DEP_1) | instskip(NEXT) | instid1(VALU_DEP_1)\n\tv_and_b32_e32 v1, 15, v0\n\tv_lshlrev_b32_e32 v2, 5, v1\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshl_add_u32 v2, s0, 9, v2\n\ts_waitcnt lgkmcnt(0)\n\ts_clause 0x1\n\tbuffer_load_b128 v[4:7], v2, s[8:11], 0 offen\n\tbuffer_load_b128 v[8:11], v2, s[8:11], 0 offen offset:16\n\ts_clause 0x1\n\tbuffer_load_b128 v[12:15], v2, s[12:15], 0 offen\n\tbuffer_load_b128 v[16:19], v2, s[12:15], 0 offen offset:16\n\ts_lshl_b32 s0, s0, 10\n\tv_and_b32_e32 v0, -16, v0\n\tv_lshlrev_b32_e32 v1, 2, v1\n\ts_delay_alu instid0(VALU_DEP_2) | instskip(NEXT) | instid1(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v0, 2, v0\n\tv_add3_u32 v21, s0, 0x100, v0\n\tv_add3_u32 v20, s0, 0x80, v0\n\tv_add3_u32 v23, s0, 0x200, v0\n\tv_add3_u32 v22, s0, 0x180, v0\n\tv_add3_u32 v25, s0, 0x300, v0\n\tv_add3_u32 v24, s0, 0x280, v0\n\tv_add3_u32 v3, v1, s0, v0\n\tv_add3_u32 v0, s0, 0x380, v0\n\tv_add_nc_u32_e32 v21, v21, v1\n\tv_add_nc_u32_e32 v20, v20, v1\n\tv_add_nc_u32_e32 v23, v23, v1\n\tv_add_nc_u32_e32 v22, v22, v1\n\tv_add_nc_u32_e32 v25, v25, v1\n\tv_add_nc_u32_e32 v24, v24, v1\n\tv_add_nc_u32_e32 v0, v0, v1\n\ts_waitcnt vmcnt(0)\n\tv_wmma_f32_16x16x16_f16 v[32:39], v[4:11], v[12:19], 0\n\ts_clause 0x7\n\tbuffer_store_b32 v32, v3, s[4:7], 0 offen\n\tbuffer_store_b32 v33, v20, s[4:7], 0 offen\n\tbuffer_store_b32 v34, v21, s[4:7], 0 offen\n\tbuffer_store_b32 v35, v22, s[4:7], 0 offen\n\tbuffer_store_b32 v36, v23, s[4:7], 0 offen\n\tbuffer_store_b32 v37, v24, s[4:7], 0 offen\n\tbuffer_store_b32 v38, v25, s[4:7], 0 offen\n\tbuffer_store_b32 v39, v0, s[4:7], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 48,
    "lds": 0,
    "scratch": 0,
    "instructions": 52,
    "code": 336,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    32,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "a",
     "type": "uint4"
    },
    {
     "binding": 1,
     "name": "b",
     "type": "uint4"
    },
    {
     "binding": 2,
     "name": "c",
     "type": "float"
    }
   ],
   "push": [],
   "matrix": true,
   "loops": false
  }
 },
 "poly": {
  "32": {
   "glsl": "#version 460\n#extension GL_EXT_control_flow_attributes : require\n// 读一次，算很多次\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer X { float x[]; };\nlayout(binding = 1) writeonly buffer Y { float y[]; };\n\nvoid main() {\n  uint i = gl_GlobalInvocationID.x;\n  float v = x[i];\n  float s = 0.5;\n  [[dont_unroll]] for (int k = 0; k < 16; ++k) {\n    s = fma(s, v, 0.25);\n    s = fma(s, v, 0.125);\n    s = fma(s, v, 0.75);\n    s = fma(s, v, 0.375);\n  }\n  y[i] = s;\n}\n",
   "lanes": 32,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_GlobalInvocationID %22 %64\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %_runtimearr_float ArrayStride 4\n               OpMemberDecorate %_struct_20 0 NonWritable\n               OpMemberDecorate %_struct_20 0 Offset 0\n               OpDecorate %_struct_20 Block\n               OpDecorate %22 DescriptorSet 0\n               OpDecorate %22 Binding 0\n               OpDecorate %_runtimearr_float_0 ArrayStride 4\n               OpMemberDecorate %_struct_62 0 NonReadable\n               OpMemberDecorate %_struct_62 0 Offset 0\n               OpDecorate %_struct_62 Block\n               OpDecorate %64 DescriptorSet 0\n               OpDecorate %64 Binding 1\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n      %float = OpTypeFloat 32\n%_runtimearr_float = OpTypeRuntimeArray %float\n %_struct_20 = OpTypeStruct %_runtimearr_float\n%_ptr_StorageBuffer__struct_20 = OpTypePointer StorageBuffer %_struct_20\n         %22 = OpVariable %_ptr_StorageBuffer__struct_20 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n%_ptr_StorageBuffer_float = OpTypePointer StorageBuffer %float\n  %float_0_5 = OpConstant %float 0.5\n     %int_16 = OpConstant %int 16\n       %bool = OpTypeBool\n %float_0_25 = OpConstant %float 0.25\n%float_0_125 = OpConstant %float 0.125\n %float_0_75 = OpConstant %float 0.75\n%float_0_375 = OpConstant %float 0.375\n      %int_1 = OpConstant %int 1\n%_runtimearr_float_0 = OpTypeRuntimeArray %float\n %_struct_62 = OpTypeStruct %_runtimearr_float_0\n%_ptr_StorageBuffer__struct_62 = OpTypePointer StorageBuffer %_struct_62\n         %64 = OpVariable %_ptr_StorageBuffer__struct_62 StorageBuffer\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %27 = OpAccessChain %_ptr_StorageBuffer_float %22 %int_0 %15\n         %28 = OpLoad %float %27\n               OpBranch %33\n         %33 = OpLabel\n         %72 = OpPhi %float %float_0_5 %5 %57 %34\n         %71 = OpPhi %int %int_0 %5 %60 %34\n         %41 = OpSLessThan %bool %71 %int_16\n               OpLoopMerge %35 %34 DontUnroll\n               OpBranchConditional %41 %34 %35\n         %34 = OpLabel\n         %45 = OpExtInst %float %1 Fma %72 %28 %float_0_25\n         %49 = OpExtInst %float %1 Fma %45 %28 %float_0_125\n         %53 = OpExtInst %float %1 Fma %49 %28 %float_0_75\n         %57 = OpExtInst %float %1 Fma %53 %28 %float_0_375\n         %60 = OpIAdd %int %71 %int_1\n               OpBranch %33\n         %35 = OpLabel\n         %67 = OpAccessChain %_ptr_StorageBuffer_float %64 %int_0 %15\n               OpStore %67 %72\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b128 s[4:7], s[2:3], null\n\tv_lshl_add_u32 v0, s0, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v0, 2, v0\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_load_b32 v1, v0, s[4:7], 0 offen\n\tv_mov_b32_e32 v2, 0.5\n\ts_mov_b32 s0, 0\n\ts_nop 0\nBB1:\n\ts_delay_alu instid0(SALU_CYCLE_1) | instskip(NEXT) | instid1(SALU_CYCLE_1)\n\ts_add_u32 s0, s0, 1\n\ts_cmp_ge_i32 s0, 16\n\ts_waitcnt vmcnt(0)\n\tv_fmaak_f32 v2, v2, v1, 0x3e800000\n\ts_delay_alu instid0(VALU_DEP_1) | instskip(NEXT) | instid1(VALU_DEP_1)\n\tv_fmaak_f32 v2, v2, v1, 0x3e000000\n\tv_fmaak_f32 v2, v2, v1, 0x3f400000\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_fmaak_f32 v2, v2, v1, 0x3ec00000\n\ts_cbranch_scc0 BB1\nBB5:\n\ts_load_b128 s[0:3], s[2:3], 0x10\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_store_b32 v2, v0, s[0:3], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 16,
    "lds": 0,
    "scratch": 0,
    "instructions": 27,
    "code": 156,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "x",
     "type": "float"
    },
    {
     "binding": 1,
     "name": "y",
     "type": "float"
    }
   ],
   "push": [],
   "matrix": false,
   "loops": true
  },
  "64": {
   "glsl": "#version 460\n#extension GL_EXT_control_flow_attributes : require\n// 读一次，算很多次\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer X { float x[]; };\nlayout(binding = 1) writeonly buffer Y { float y[]; };\n\nvoid main() {\n  uint i = gl_GlobalInvocationID.x;\n  float v = x[i];\n  float s = 0.5;\n  [[dont_unroll]] for (int k = 0; k < 16; ++k) {\n    s = fma(s, v, 0.25);\n    s = fma(s, v, 0.125);\n    s = fma(s, v, 0.75);\n    s = fma(s, v, 0.375);\n  }\n  y[i] = s;\n}\n",
   "lanes": 64,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_GlobalInvocationID %22 %64\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %_runtimearr_float ArrayStride 4\n               OpMemberDecorate %_struct_20 0 NonWritable\n               OpMemberDecorate %_struct_20 0 Offset 0\n               OpDecorate %_struct_20 Block\n               OpDecorate %22 DescriptorSet 0\n               OpDecorate %22 Binding 0\n               OpDecorate %_runtimearr_float_0 ArrayStride 4\n               OpMemberDecorate %_struct_62 0 NonReadable\n               OpMemberDecorate %_struct_62 0 Offset 0\n               OpDecorate %_struct_62 Block\n               OpDecorate %64 DescriptorSet 0\n               OpDecorate %64 Binding 1\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n      %float = OpTypeFloat 32\n%_runtimearr_float = OpTypeRuntimeArray %float\n %_struct_20 = OpTypeStruct %_runtimearr_float\n%_ptr_StorageBuffer__struct_20 = OpTypePointer StorageBuffer %_struct_20\n         %22 = OpVariable %_ptr_StorageBuffer__struct_20 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n%_ptr_StorageBuffer_float = OpTypePointer StorageBuffer %float\n  %float_0_5 = OpConstant %float 0.5\n     %int_16 = OpConstant %int 16\n       %bool = OpTypeBool\n %float_0_25 = OpConstant %float 0.25\n%float_0_125 = OpConstant %float 0.125\n %float_0_75 = OpConstant %float 0.75\n%float_0_375 = OpConstant %float 0.375\n      %int_1 = OpConstant %int 1\n%_runtimearr_float_0 = OpTypeRuntimeArray %float\n %_struct_62 = OpTypeStruct %_runtimearr_float_0\n%_ptr_StorageBuffer__struct_62 = OpTypePointer StorageBuffer %_struct_62\n         %64 = OpVariable %_ptr_StorageBuffer__struct_62 StorageBuffer\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %27 = OpAccessChain %_ptr_StorageBuffer_float %22 %int_0 %15\n         %28 = OpLoad %float %27\n               OpBranch %33\n         %33 = OpLabel\n         %72 = OpPhi %float %float_0_5 %5 %57 %34\n         %71 = OpPhi %int %int_0 %5 %60 %34\n         %41 = OpSLessThan %bool %71 %int_16\n               OpLoopMerge %35 %34 DontUnroll\n               OpBranchConditional %41 %34 %35\n         %34 = OpLabel\n         %45 = OpExtInst %float %1 Fma %72 %28 %float_0_25\n         %49 = OpExtInst %float %1 Fma %45 %28 %float_0_125\n         %53 = OpExtInst %float %1 Fma %49 %28 %float_0_75\n         %57 = OpExtInst %float %1 Fma %53 %28 %float_0_375\n         %60 = OpIAdd %int %71 %int_1\n               OpBranch %33\n         %35 = OpLabel\n         %67 = OpAccessChain %_ptr_StorageBuffer_float %64 %int_0 %15\n               OpStore %67 %72\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b128 s[4:7], s[2:3], null\n\tv_lshl_add_u32 v0, s0, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v0, 2, v0\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_load_b32 v1, v0, s[4:7], 0 offen\n\ts_mov_b32 s0, 0\n\tv_mov_b32_e32 v2, 0.5\n\ts_nop 0\nBB1:\n\ts_add_u32 s0, s0, 1\n\ts_delay_alu instid0(SALU_CYCLE_1) | instskip(SKIP_1) | instid1(VALU_DEP_1)\n\ts_cmp_ge_i32 s0, 16\n\ts_waitcnt vmcnt(0)\n\tv_fmaak_f32 v2, v2, v1, 0x3e800000\n\ts_delay_alu instid0(VALU_DEP_1) | instskip(NEXT) | instid1(VALU_DEP_1)\n\tv_fmaak_f32 v2, v2, v1, 0x3e000000\n\tv_fmaak_f32 v2, v2, v1, 0x3f400000\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_fmaak_f32 v2, v2, v1, 0x3ec00000\n\ts_cbranch_scc0 BB1\nBB5:\n\ts_load_b128 s[0:3], s[2:3], 0x10\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_store_b32 v2, v0, s[0:3], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 8,
    "lds": 0,
    "scratch": 0,
    "instructions": 27,
    "code": 156,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "x",
     "type": "float"
    },
    {
     "binding": 1,
     "name": "y",
     "type": "float"
    }
   ],
   "push": [],
   "matrix": false,
   "loops": true
  }
 },
 "share": {
  "32": {
   "glsl": "#version 460\n// 同组的线程通过共享内存交换数据\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer X { float x[]; };\nlayout(binding = 1) writeonly buffer Y { float y[]; };\nshared float box[64];\n\nvoid main() {\n  uint me = gl_LocalInvocationID.x;\n  uint i = gl_GlobalInvocationID.x;\n  box[me] = x[i];\n  barrier();\n  y[i] = box[me] + box[(me + 1) & 63] + box[(me + 32) & 63];\n}\n",
   "lanes": 32,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_LocalInvocationID %gl_GlobalInvocationID %24 %29 %43\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_LocalInvocationID BuiltIn LocalInvocationId\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %_runtimearr_float ArrayStride 4\n               OpMemberDecorate %_struct_27 0 NonWritable\n               OpMemberDecorate %_struct_27 0 Offset 0\n               OpDecorate %_struct_27 Block\n               OpDecorate %29 DescriptorSet 0\n               OpDecorate %29 Binding 0\n               OpDecorate %_runtimearr_float_0 ArrayStride 4\n               OpMemberDecorate %_struct_41 0 NonReadable\n               OpMemberDecorate %_struct_41 0 Offset 0\n               OpDecorate %_struct_41 Block\n               OpDecorate %43 DescriptorSet 0\n               OpDecorate %43 Binding 1\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_LocalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n      %float = OpTypeFloat 32\n    %uint_64 = OpConstant %uint 64\n%_arr_float_uint_64 = OpTypeArray %float %uint_64\n%_ptr_Workgroup__arr_float_uint_64 = OpTypePointer Workgroup %_arr_float_uint_64\n         %24 = OpVariable %_ptr_Workgroup__arr_float_uint_64 Workgroup\n%_runtimearr_float = OpTypeRuntimeArray %float\n %_struct_27 = OpTypeStruct %_runtimearr_float\n%_ptr_StorageBuffer__struct_27 = OpTypePointer StorageBuffer %_struct_27\n         %29 = OpVariable %_ptr_StorageBuffer__struct_27 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n%_ptr_StorageBuffer_float = OpTypePointer StorageBuffer %float\n%_ptr_Workgroup_float = OpTypePointer Workgroup %float\n     %uint_2 = OpConstant %uint 2\n   %uint_264 = OpConstant %uint 264\n%_runtimearr_float_0 = OpTypeRuntimeArray %float\n %_struct_41 = OpTypeStruct %_runtimearr_float_0\n%_ptr_StorageBuffer__struct_41 = OpTypePointer StorageBuffer %_struct_41\n         %43 = OpVariable %_ptr_StorageBuffer__struct_41 StorageBuffer\n     %uint_1 = OpConstant %uint 1\n    %uint_63 = OpConstant %uint 63\n    %uint_32 = OpConstant %uint 32\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_LocalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %18 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %19 = OpLoad %uint %18\n         %34 = OpAccessChain %_ptr_StorageBuffer_float %29 %int_0 %19\n         %35 = OpLoad %float %34\n         %37 = OpAccessChain %_ptr_Workgroup_float %24 %15\n               OpStore %37 %35\n               OpControlBarrier %uint_2 %uint_2 %uint_264\n         %47 = OpLoad %float %37\n         %50 = OpIAdd %uint %15 %uint_1\n         %52 = OpBitwiseAnd %uint %50 %uint_63\n         %53 = OpAccessChain %_ptr_Workgroup_float %24 %52\n         %54 = OpLoad %float %53\n         %55 = OpFAdd %float %47 %54\n         %58 = OpIAdd %uint %15 %uint_32\n         %59 = OpBitwiseAnd %uint %58 %uint_63\n         %60 = OpAccessChain %_ptr_Workgroup_float %24 %59\n         %61 = OpLoad %float %60\n         %62 = OpFAdd %float %55 %61\n         %63 = OpAccessChain %_ptr_StorageBuffer_float %43 %int_0 %19\n               OpStore %63 %62\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b256 s[8:15], s[2:3], null\n\tv_lshl_add_u32 v1, s0, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v1, 2, v1\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_load_b32 v2, v1, s[8:11], 0 offen\n\tv_lshlrev_b32_e32 v3, 2, v0\n\tv_add_nc_u32_e32 v4, 1, v0\n\tv_add_nc_u32_e32 v0, 32, v0\n\ts_delay_alu instid0(VALU_DEP_2) | instskip(SKIP_1) | instid1(VALU_DEP_2)\n\tv_and_b32_e32 v4, 63, v4\n\tv_and_b32_e32 v0, 63, v0\n\tv_lshlrev_b32_e32 v4, 2, v4\n\tv_lshlrev_b32_e32 v0, 2, v0\n\ts_waitcnt vmcnt(0)\n\tds_store_b32 v3, v2\n\ts_waitcnt lgkmcnt(0)\n\ts_barrier\n\tds_load_b32 v3, v3\n\tds_load_b32 v4, v4\n\tds_load_b32 v0, v0\n\ts_waitcnt lgkmcnt(1)\n\tv_add_f32_e32 v3, v3, v4\n\ts_waitcnt lgkmcnt(0)\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_add_f32_e32 v3, v3, v0\n\tbuffer_store_b32 v3, v1, s[12:15], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 16,
    "lds": 512,
    "scratch": 0,
    "instructions": 32,
    "code": 160,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "x",
     "type": "float"
    },
    {
     "binding": 1,
     "name": "y",
     "type": "float"
    }
   ],
   "push": [],
   "matrix": false,
   "loops": false
  },
  "64": {
   "glsl": "#version 460\n// 同组的线程通过共享内存交换数据\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer X { float x[]; };\nlayout(binding = 1) writeonly buffer Y { float y[]; };\nshared float box[64];\n\nvoid main() {\n  uint me = gl_LocalInvocationID.x;\n  uint i = gl_GlobalInvocationID.x;\n  box[me] = x[i];\n  barrier();\n  y[i] = box[me] + box[(me + 1) & 63] + box[(me + 32) & 63];\n}\n",
   "lanes": 64,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_LocalInvocationID %gl_GlobalInvocationID %24 %29 %43\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_LocalInvocationID BuiltIn LocalInvocationId\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %_runtimearr_float ArrayStride 4\n               OpMemberDecorate %_struct_27 0 NonWritable\n               OpMemberDecorate %_struct_27 0 Offset 0\n               OpDecorate %_struct_27 Block\n               OpDecorate %29 DescriptorSet 0\n               OpDecorate %29 Binding 0\n               OpDecorate %_runtimearr_float_0 ArrayStride 4\n               OpMemberDecorate %_struct_41 0 NonReadable\n               OpMemberDecorate %_struct_41 0 Offset 0\n               OpDecorate %_struct_41 Block\n               OpDecorate %43 DescriptorSet 0\n               OpDecorate %43 Binding 1\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_LocalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n      %float = OpTypeFloat 32\n    %uint_64 = OpConstant %uint 64\n%_arr_float_uint_64 = OpTypeArray %float %uint_64\n%_ptr_Workgroup__arr_float_uint_64 = OpTypePointer Workgroup %_arr_float_uint_64\n         %24 = OpVariable %_ptr_Workgroup__arr_float_uint_64 Workgroup\n%_runtimearr_float = OpTypeRuntimeArray %float\n %_struct_27 = OpTypeStruct %_runtimearr_float\n%_ptr_StorageBuffer__struct_27 = OpTypePointer StorageBuffer %_struct_27\n         %29 = OpVariable %_ptr_StorageBuffer__struct_27 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n%_ptr_StorageBuffer_float = OpTypePointer StorageBuffer %float\n%_ptr_Workgroup_float = OpTypePointer Workgroup %float\n     %uint_2 = OpConstant %uint 2\n   %uint_264 = OpConstant %uint 264\n%_runtimearr_float_0 = OpTypeRuntimeArray %float\n %_struct_41 = OpTypeStruct %_runtimearr_float_0\n%_ptr_StorageBuffer__struct_41 = OpTypePointer StorageBuffer %_struct_41\n         %43 = OpVariable %_ptr_StorageBuffer__struct_41 StorageBuffer\n     %uint_1 = OpConstant %uint 1\n    %uint_63 = OpConstant %uint 63\n    %uint_32 = OpConstant %uint 32\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_LocalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %18 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %19 = OpLoad %uint %18\n         %34 = OpAccessChain %_ptr_StorageBuffer_float %29 %int_0 %19\n         %35 = OpLoad %float %34\n         %37 = OpAccessChain %_ptr_Workgroup_float %24 %15\n               OpStore %37 %35\n               OpControlBarrier %uint_2 %uint_2 %uint_264\n         %47 = OpLoad %float %37\n         %50 = OpIAdd %uint %15 %uint_1\n         %52 = OpBitwiseAnd %uint %50 %uint_63\n         %53 = OpAccessChain %_ptr_Workgroup_float %24 %52\n         %54 = OpLoad %float %53\n         %55 = OpFAdd %float %47 %54\n         %58 = OpIAdd %uint %15 %uint_32\n         %59 = OpBitwiseAnd %uint %58 %uint_63\n         %60 = OpAccessChain %_ptr_Workgroup_float %24 %59\n         %61 = OpLoad %float %60\n         %62 = OpFAdd %float %55 %61\n         %63 = OpAccessChain %_ptr_StorageBuffer_float %43 %int_0 %19\n               OpStore %63 %62\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b256 s[8:15], s[2:3], null\n\tv_lshl_add_u32 v1, s0, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_lshlrev_b32_e32 v1, 2, v1\n\ts_waitcnt lgkmcnt(0)\n\tbuffer_load_b32 v2, v1, s[8:11], 0 offen\n\tv_lshlrev_b32_e32 v3, 2, v0\n\tv_add_nc_u32_e32 v4, 1, v0\n\tv_add_nc_u32_e32 v0, 32, v0\n\ts_delay_alu instid0(VALU_DEP_2) | instskip(SKIP_1) | instid1(VALU_DEP_2)\n\tv_and_b32_e32 v4, 63, v4\n\tv_and_b32_e32 v0, 63, v0\n\tv_lshlrev_b32_e32 v4, 2, v4\n\tv_lshlrev_b32_e32 v0, 2, v0\n\ts_waitcnt vmcnt(0)\n\tds_store_b32 v3, v2\n\tds_load_b32 v3, v3\n\tds_load_b32 v4, v4\n\tds_load_b32 v0, v0\n\ts_waitcnt lgkmcnt(1)\n\tv_add_f32_e32 v3, v3, v4\n\ts_waitcnt lgkmcnt(0)\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_add_f32_e32 v3, v3, v0\n\tbuffer_store_b32 v3, v1, s[12:15], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 8,
    "lds": 512,
    "scratch": 0,
    "instructions": 30,
    "code": 152,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "x",
     "type": "float"
    },
    {
     "binding": 1,
     "name": "y",
     "type": "float"
    }
   ],
   "push": [],
   "matrix": false,
   "loops": false
  }
 },
 "together": {
  "32": {
   "glsl": "#version 460\n// 同样读 4 次，但地址一开始就都知道\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer X { uint x[]; };\nlayout(binding = 1) writeonly buffer Out { uint result[]; };\n\nvoid main() {\n  uint i = gl_GlobalInvocationID.x;\n  uint n = gl_NumWorkGroups.x * 64;\n  uint a = x[i];\n  uint b = x[i + n];\n  uint c = x[i + 2 * n];\n  uint d = x[i + 3 * n];\n  result[i] = a ^ b ^ c ^ d;\n}\n",
   "lanes": 32,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_GlobalInvocationID %gl_NumWorkGroups %26 %58\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %gl_NumWorkGroups BuiltIn NumWorkgroups\n               OpDecorate %_runtimearr_uint ArrayStride 4\n               OpMemberDecorate %_struct_24 0 NonWritable\n               OpMemberDecorate %_struct_24 0 Offset 0\n               OpDecorate %_struct_24 Block\n               OpDecorate %26 DescriptorSet 0\n               OpDecorate %26 Binding 0\n               OpDecorate %_runtimearr_uint_0 ArrayStride 4\n               OpMemberDecorate %_struct_56 0 NonReadable\n               OpMemberDecorate %_struct_56 0 Offset 0\n               OpDecorate %_struct_56 Block\n               OpDecorate %58 DescriptorSet 0\n               OpDecorate %58 Binding 1\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n%gl_NumWorkGroups = OpVariable %_ptr_Input_v3uint Input\n    %uint_64 = OpConstant %uint 64\n%_runtimearr_uint = OpTypeRuntimeArray %uint\n %_struct_24 = OpTypeStruct %_runtimearr_uint\n%_ptr_StorageBuffer__struct_24 = OpTypePointer StorageBuffer %_struct_24\n         %26 = OpVariable %_ptr_StorageBuffer__struct_24 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n%_ptr_StorageBuffer_uint = OpTypePointer StorageBuffer %uint\n%_runtimearr_uint_0 = OpTypeRuntimeArray %uint\n %_struct_56 = OpTypeStruct %_runtimearr_uint_0\n%_ptr_StorageBuffer__struct_56 = OpTypePointer StorageBuffer %_struct_56\n         %58 = OpVariable %_ptr_StorageBuffer__struct_56 StorageBuffer\n   %uint_128 = OpConstant %uint 128\n   %uint_192 = OpConstant %uint 192\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %18 = OpAccessChain %_ptr_Input_uint %gl_NumWorkGroups %uint_0\n         %19 = OpLoad %uint %18\n         %21 = OpIMul %uint %19 %uint_64\n         %31 = OpAccessChain %_ptr_StorageBuffer_uint %26 %int_0 %15\n         %32 = OpLoad %uint %31\n         %36 = OpIAdd %uint %15 %21\n         %37 = OpAccessChain %_ptr_StorageBuffer_uint %26 %int_0 %36\n         %38 = OpLoad %uint %37\n         %43 = OpIMul %uint %19 %uint_128\n         %44 = OpIAdd %uint %15 %43\n         %45 = OpAccessChain %_ptr_StorageBuffer_uint %26 %int_0 %44\n         %46 = OpLoad %uint %45\n         %51 = OpIMul %uint %19 %uint_192\n         %52 = OpIAdd %uint %15 %51\n         %53 = OpAccessChain %_ptr_StorageBuffer_uint %26 %int_0 %52\n         %54 = OpLoad %uint %53\n         %62 = OpBitwiseXor %uint %32 %38\n         %64 = OpBitwiseXor %uint %62 %46\n         %66 = OpBitwiseXor %uint %64 %54\n         %67 = OpAccessChain %_ptr_StorageBuffer_uint %58 %int_0 %15\n               OpStore %67 %66\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b256 s[8:15], s[2:3], null\n\tv_lshl_add_u32 v0, s6, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1) | instskip(SKIP_3) | instid1(SALU_CYCLE_1)\n\tv_lshlrev_b32_e32 v1, 2, v0\n\tv_lshl_add_u32 v2, s0, 6, v0\n\tv_lshl_add_u32 v3, s0, 7, v0\n\ts_mulk_i32 s0, 0xc0\n\tv_add_lshl_u32 v0, s0, v0, 2\n\tv_lshlrev_b32_e32 v2, 2, v2\n\tv_lshlrev_b32_e32 v3, 2, v3\n\ts_waitcnt lgkmcnt(0)\n\ts_clause 0x3\n\tbuffer_load_b32 v4, v1, s[8:11], 0 offen\n\tbuffer_load_b32 v2, v2, s[8:11], 0 offen\n\tbuffer_load_b32 v3, v3, s[8:11], 0 offen\n\tbuffer_load_b32 v0, v0, s[8:11], 0 offen\n\ts_waitcnt vmcnt(1)\n\tv_xor3_b32 v3, v3, v4, v2\n\ts_waitcnt vmcnt(0)\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_xor_b32_e32 v3, v3, v0\n\tbuffer_store_b32 v3, v1, s[12:15], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 16,
    "lds": 0,
    "scratch": 0,
    "instructions": 27,
    "code": 152,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "x",
     "type": "uint"
    },
    {
     "binding": 1,
     "name": "result",
     "type": "uint"
    }
   ],
   "push": [],
   "matrix": false,
   "loops": false
  },
  "64": {
   "glsl": "#version 460\n// 同样读 4 次，但地址一开始就都知道\nlayout(local_size_x = 64) in;\nlayout(binding = 0) readonly buffer X { uint x[]; };\nlayout(binding = 1) writeonly buffer Out { uint result[]; };\n\nvoid main() {\n  uint i = gl_GlobalInvocationID.x;\n  uint n = gl_NumWorkGroups.x * 64;\n  uint a = x[i];\n  uint b = x[i + n];\n  uint c = x[i + 2 * n];\n  uint d = x[i + 3 * n];\n  result[i] = a ^ b ^ c ^ d;\n}\n",
   "lanes": 64,
   "spirv": "               OpCapability Shader\n          %1 = OpExtInstImport \"GLSL.std.450\"\n               OpMemoryModel Logical GLSL450\n               OpEntryPoint GLCompute %4 \"main\" %gl_GlobalInvocationID %gl_NumWorkGroups %26 %58\n               OpExecutionMode %4 LocalSize 64 1 1\n               OpDecorate %gl_GlobalInvocationID BuiltIn GlobalInvocationId\n               OpDecorate %gl_NumWorkGroups BuiltIn NumWorkgroups\n               OpDecorate %_runtimearr_uint ArrayStride 4\n               OpMemberDecorate %_struct_24 0 NonWritable\n               OpMemberDecorate %_struct_24 0 Offset 0\n               OpDecorate %_struct_24 Block\n               OpDecorate %26 DescriptorSet 0\n               OpDecorate %26 Binding 0\n               OpDecorate %_runtimearr_uint_0 ArrayStride 4\n               OpMemberDecorate %_struct_56 0 NonReadable\n               OpMemberDecorate %_struct_56 0 Offset 0\n               OpDecorate %_struct_56 Block\n               OpDecorate %58 DescriptorSet 0\n               OpDecorate %58 Binding 1\n       %void = OpTypeVoid\n          %3 = OpTypeFunction %void\n       %uint = OpTypeInt 32 0\n     %v3uint = OpTypeVector %uint 3\n%_ptr_Input_v3uint = OpTypePointer Input %v3uint\n%gl_GlobalInvocationID = OpVariable %_ptr_Input_v3uint Input\n     %uint_0 = OpConstant %uint 0\n%_ptr_Input_uint = OpTypePointer Input %uint\n%gl_NumWorkGroups = OpVariable %_ptr_Input_v3uint Input\n    %uint_64 = OpConstant %uint 64\n%_runtimearr_uint = OpTypeRuntimeArray %uint\n %_struct_24 = OpTypeStruct %_runtimearr_uint\n%_ptr_StorageBuffer__struct_24 = OpTypePointer StorageBuffer %_struct_24\n         %26 = OpVariable %_ptr_StorageBuffer__struct_24 StorageBuffer\n        %int = OpTypeInt 32 1\n      %int_0 = OpConstant %int 0\n%_ptr_StorageBuffer_uint = OpTypePointer StorageBuffer %uint\n%_runtimearr_uint_0 = OpTypeRuntimeArray %uint\n %_struct_56 = OpTypeStruct %_runtimearr_uint_0\n%_ptr_StorageBuffer__struct_56 = OpTypePointer StorageBuffer %_struct_56\n         %58 = OpVariable %_ptr_StorageBuffer__struct_56 StorageBuffer\n   %uint_128 = OpConstant %uint 128\n   %uint_192 = OpConstant %uint 192\n          %4 = OpFunction %void None %3\n          %5 = OpLabel\n         %14 = OpAccessChain %_ptr_Input_uint %gl_GlobalInvocationID %uint_0\n         %15 = OpLoad %uint %14\n         %18 = OpAccessChain %_ptr_Input_uint %gl_NumWorkGroups %uint_0\n         %19 = OpLoad %uint %18\n         %21 = OpIMul %uint %19 %uint_64\n         %31 = OpAccessChain %_ptr_StorageBuffer_uint %26 %int_0 %15\n         %32 = OpLoad %uint %31\n         %36 = OpIAdd %uint %15 %21\n         %37 = OpAccessChain %_ptr_StorageBuffer_uint %26 %int_0 %36\n         %38 = OpLoad %uint %37\n         %43 = OpIMul %uint %19 %uint_128\n         %44 = OpIAdd %uint %15 %43\n         %45 = OpAccessChain %_ptr_StorageBuffer_uint %26 %int_0 %44\n         %46 = OpLoad %uint %45\n         %51 = OpIMul %uint %19 %uint_192\n         %52 = OpIAdd %uint %15 %51\n         %53 = OpAccessChain %_ptr_StorageBuffer_uint %26 %int_0 %52\n         %54 = OpLoad %uint %53\n         %62 = OpBitwiseXor %uint %32 %38\n         %64 = OpBitwiseXor %uint %62 %46\n         %66 = OpBitwiseXor %uint %64 %54\n         %67 = OpAccessChain %_ptr_StorageBuffer_uint %58 %int_0 %15\n               OpStore %67 %66\n               OpReturn\n               OpFunctionEnd\n",
   "isa": "BB0:\n\ts_mov_b32 s0, s3\n\ts_movk_i32 s3, 0x8000\n\ts_load_b256 s[8:15], s[2:3], null\n\tv_lshl_add_u32 v0, s6, 6, v0\n\ts_delay_alu instid0(VALU_DEP_1) | instskip(SKIP_3) | instid1(SALU_CYCLE_1)\n\tv_lshlrev_b32_e32 v1, 2, v0\n\tv_lshl_add_u32 v2, s0, 6, v0\n\tv_lshl_add_u32 v3, s0, 7, v0\n\ts_mulk_i32 s0, 0xc0\n\tv_add_lshl_u32 v0, s0, v0, 2\n\tv_lshlrev_b32_e32 v2, 2, v2\n\tv_lshlrev_b32_e32 v3, 2, v3\n\ts_waitcnt lgkmcnt(0)\n\ts_clause 0x3\n\tbuffer_load_b32 v4, v1, s[8:11], 0 offen\n\tbuffer_load_b32 v2, v2, s[8:11], 0 offen\n\tbuffer_load_b32 v3, v3, s[8:11], 0 offen\n\tbuffer_load_b32 v0, v0, s[8:11], 0 offen\n\ts_waitcnt vmcnt(1)\n\tv_xor3_b32 v3, v3, v4, v2\n\ts_waitcnt vmcnt(0)\n\ts_delay_alu instid0(VALU_DEP_1)\n\tv_xor_b32_e32 v3, v3, v0\n\tbuffer_store_b32 v3, v1, s[12:15], 0 offen\n\ts_nop 0\n\ts_sendmsg sendmsg(MSG_DEALLOC_VGPRS)\n\ts_endpgm",
   "stats": {
    "vgprs": 8,
    "lds": 0,
    "scratch": 0,
    "instructions": 27,
    "code": 152,
    "spilled": 0
   },
   "driver": "Mesa 25.2.8-0ubuntu0.24.04.5",
   "local": [
    64,
    1,
    1
   ],
   "buffers": [
    {
     "binding": 0,
     "name": "x",
     "type": "uint"
    },
    {
     "binding": 1,
     "name": "result",
     "type": "uint"
    }
   ],
   "push": [],
   "matrix": false,
   "loops": false
  }
 }
};
