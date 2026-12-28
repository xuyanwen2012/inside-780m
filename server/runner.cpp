// Runs one compute shader and prints what happened as JSON.
//
//   runner FILE.spv LANES X,Y,Z BINDINGS PUSH SECONDS
//     LANES     subgroup size, 32 or 64
//     BINDINGS  binding.bytes.kind,...   kind f: floats 0 to 2, u: a random cycle through all elements,
//               h: 16-bit floats 0 to 2 in steps of 1/4, z: zeros
//     PUSH      up to 32 numbers: 2.0 is a float, 2 is an integer, - is none
//     SECONDS   how long to measure, after a warm-up of 0.3 s that lets the clock rise; 0: one dispatch and no more
//
// Every submission holds enough dispatches for about 5 ms. The time of a dispatch comes from the GPU's timestamps.
#include <vulkan/vulkan.h>

#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <glob.h>
#include <iterator>
#include <numeric>
#include <random>
#include <string>
#include <vector>

#define CHECK(call)                                                  \
    if (VkResult result = (call); result != VK_SUCCESS) {            \
        std::fprintf(stderr, "%s failed: %d\n", #call, int(result)); \
        std::_Exit(1);                                               \
    }

struct Buffer {
    uint32_t binding;
    VkDeviceSize bytes;
    char kind;
    VkBuffer buffer;
    VkDeviceMemory memory;
    uint32_t* data;
};

static double now() {
    return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();
}

// The clock of an AMD GPU in MHz, 0 where the kernel does not tell.
static double clock_mhz() {
    glob_t found{};
    double mhz = 0;
    if (!glob("/sys/class/drm/card*/device/hwmon/hwmon*/freq1_input", 0, nullptr, &found) && found.gl_pathc) {
        double hz = 0;
        if (std::ifstream(found.gl_pathv[0]) >> hz) mhz = hz / 1e6;
    }
    globfree(&found);
    return mhz;
}

int main(int argc, char** argv) {
    if (argc != 7) return std::fprintf(stderr, "runner FILE.spv LANES X,Y,Z BINDINGS PUSH SECONDS\n"), 2;
    std::ifstream file(argv[1], std::ios::binary);
    const std::vector<char> code{std::istreambuf_iterator<char>(file), {}};
    uint32_t groups[3] = {1, 1, 1};
    if (std::sscanf(argv[3], "%u,%u,%u", &groups[0], &groups[1], &groups[2]) != 3 || code.size() < 20) return 2;
    const double seconds = std::atof(argv[6]);

    VkApplicationInfo app{VK_STRUCTURE_TYPE_APPLICATION_INFO, nullptr, nullptr, 0, nullptr, 0, VK_API_VERSION_1_3};
    VkInstanceCreateInfo instance_info{VK_STRUCTURE_TYPE_INSTANCE_CREATE_INFO, nullptr, 0, &app};
    VkInstance instance;
    CHECK(vkCreateInstance(&instance_info, nullptr, &instance));
    uint32_t count = 1;
    VkPhysicalDevice gpu;
    vkEnumeratePhysicalDevices(instance, &count, &gpu);
    if (!count) return std::fprintf(stderr, "no Vulkan device\n"), 1;
    VkPhysicalDeviceDriverProperties driver{VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_DRIVER_PROPERTIES};
    VkPhysicalDeviceProperties2 properties{VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_PROPERTIES_2, &driver};
    vkGetPhysicalDeviceProperties2(gpu, &properties);

    vkEnumerateDeviceExtensionProperties(gpu, nullptr, &count, nullptr);
    std::vector<VkExtensionProperties> known(count);
    vkEnumerateDeviceExtensionProperties(gpu, nullptr, &count, known.data());
    const bool has_matrix = std::any_of(known.begin(), known.end(), [](const auto& one) {
        return !std::strcmp(one.extensionName, "VK_KHR_cooperative_matrix");
    });
    std::vector<const char*> extensions;
    if (has_matrix) extensions.push_back("VK_KHR_cooperative_matrix");
    VkPhysicalDeviceCooperativeMatrixFeaturesKHR matrix{VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_COOPERATIVE_MATRIX_FEATURES_KHR};
    VkPhysicalDeviceVulkan13Features v13{VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_3_FEATURES, has_matrix ? &matrix : nullptr};
    VkPhysicalDeviceVulkan12Features v12{VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_2_FEATURES, &v13};
    VkPhysicalDeviceVulkan11Features v11{VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_1_FEATURES, &v12};
    VkPhysicalDeviceFeatures2 features{VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_FEATURES_2, &v11};
    vkGetPhysicalDeviceFeatures2(gpu, &features);
    // Robust access stays on, unlike in compile_only: these shaders are written by hand, and a wrong index must not
    // reach the memory of someone else.

    vkGetPhysicalDeviceQueueFamilyProperties(gpu, &count, nullptr);
    std::vector<VkQueueFamilyProperties> families(count);
    vkGetPhysicalDeviceQueueFamilyProperties(gpu, &count, families.data());
    uint32_t family = 0;
    while (family < count && !(families[family].queueFlags & VK_QUEUE_COMPUTE_BIT)) ++family;
    if (family == count || !families[family].timestampValidBits) return std::fprintf(stderr, "no queue with timestamps\n"), 1;
    const float priority = 1;
    VkDeviceQueueCreateInfo queue_info{VK_STRUCTURE_TYPE_DEVICE_QUEUE_CREATE_INFO, nullptr, 0, family, 1, &priority};
    VkDeviceCreateInfo device_info{VK_STRUCTURE_TYPE_DEVICE_CREATE_INFO, &features, 0, 1, &queue_info, 0, nullptr,
                                   uint32_t(extensions.size()), extensions.data()};
    VkDevice device;
    CHECK(vkCreateDevice(gpu, &device_info, nullptr, &device));
    VkQueue queue;
    vkGetDeviceQueue(device, family, 0, &queue);

    std::vector<Buffer> buffers;
    for (char* text = argv[4]; *text && *text != '-';) {
        Buffer one{};
        unsigned long long bytes;
        int length = 0;
        if (std::sscanf(text, "%u.%llu.%c%n", &one.binding, &bytes, &one.kind, &length) != 3) return 2;
        one.bytes = bytes;
        buffers.push_back(one);
        text += length + (text[length] == ',');
    }
    VkPhysicalDeviceMemoryProperties memory;
    vkGetPhysicalDeviceMemoryProperties(gpu, &memory);
    std::vector<VkDescriptorSetLayoutBinding> bindings;
    std::mt19937 random(780);
    for (auto& one : buffers) {
        VkBufferCreateInfo info{VK_STRUCTURE_TYPE_BUFFER_CREATE_INFO, nullptr, 0, one.bytes, VK_BUFFER_USAGE_STORAGE_BUFFER_BIT};
        CHECK(vkCreateBuffer(device, &info, nullptr, &one.buffer));
        VkMemoryRequirements needs;
        vkGetBufferMemoryRequirements(device, one.buffer, &needs);
        uint32_t type = 0;
        const auto wanted = VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT;
        while (type < memory.memoryTypeCount && !((needs.memoryTypeBits >> type & 1) &&
                                                  (memory.memoryTypes[type].propertyFlags & wanted) == wanted))
            ++type;
        VkMemoryAllocateInfo allocate{VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO, nullptr, needs.size, type};
        CHECK(vkAllocateMemory(device, &allocate, nullptr, &one.memory));
        CHECK(vkBindBufferMemory(device, one.buffer, one.memory, 0));
        CHECK(vkMapMemory(device, one.memory, 0, VK_WHOLE_SIZE, 0, reinterpret_cast<void**>(&one.data)));
        const uint32_t words = uint32_t(one.bytes / 4);
        if (one.kind == 'u') {
            std::vector<uint32_t> order(words);
            std::iota(order.begin(), order.end(), 0u);
            std::shuffle(order.begin(), order.end(), random);
            std::vector<uint32_t> next(words);
            for (uint32_t i = 0; i < words; ++i) next[order[i]] = order[(i + 1) % words];
            std::memcpy(one.data, next.data(), words * 4ull);
        } else if (one.kind == 'h') {
            const uint32_t quarters[] = {0, 0x3400, 0x3800, 0x3a00, 0x3c00, 0x3d00, 0x3e00, 0x3f00, 0x4000};
            for (uint32_t i = 0; i < words; ++i) one.data[i] = quarters[2 * i % 9] | quarters[(2 * i + 1) % 9] << 16;
        } else {
            for (uint32_t i = 0; i < words; ++i) {
                const float value = one.kind == 'f' ? float(i % 201) / 100.0f : 0.0f;
                std::memcpy(one.data + i, &value, 4);
            }
        }
        bindings.push_back({one.binding, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, 1, VK_SHADER_STAGE_COMPUTE_BIT, nullptr});
    }

    VkDescriptorSetLayoutCreateInfo set_info{VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO, nullptr, 0,
                                             uint32_t(bindings.size()), bindings.data()};
    VkDescriptorSetLayout set_layout;
    CHECK(vkCreateDescriptorSetLayout(device, &set_info, nullptr, &set_layout));
    VkPushConstantRange range{VK_SHADER_STAGE_COMPUTE_BIT, 0, 128};
    VkPipelineLayoutCreateInfo layout_info{VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO, nullptr, 0, 1, &set_layout, 1, &range};
    VkPipelineLayout layout;
    CHECK(vkCreatePipelineLayout(device, &layout_info, nullptr, &layout));
    VkDescriptorPoolSize size{VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, std::max(1u, uint32_t(buffers.size()))};
    VkDescriptorPoolCreateInfo pool_info{VK_STRUCTURE_TYPE_DESCRIPTOR_POOL_CREATE_INFO, nullptr, 0, 1, 1, &size};
    VkDescriptorPool pool;
    CHECK(vkCreateDescriptorPool(device, &pool_info, nullptr, &pool));
    VkDescriptorSetAllocateInfo set_allocate{VK_STRUCTURE_TYPE_DESCRIPTOR_SET_ALLOCATE_INFO, nullptr, pool, 1, &set_layout};
    VkDescriptorSet set;
    CHECK(vkAllocateDescriptorSets(device, &set_allocate, &set));
    for (const auto& one : buffers) {
        VkDescriptorBufferInfo info{one.buffer, 0, VK_WHOLE_SIZE};
        VkWriteDescriptorSet write{VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, set, one.binding, 0, 1,
                                   VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, nullptr, &info};
        vkUpdateDescriptorSets(device, 1, &write, 0, nullptr);
    }
    VkShaderModuleCreateInfo module_info{VK_STRUCTURE_TYPE_SHADER_MODULE_CREATE_INFO, nullptr, 0, code.size(),
                                         reinterpret_cast<const uint32_t*>(code.data())};
    VkShaderModule module;
    CHECK(vkCreateShaderModule(device, &module_info, nullptr, &module));
    VkPhysicalDeviceVulkan13Properties limits{VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_3_PROPERTIES};
    VkPhysicalDeviceProperties2 more{VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_PROPERTIES_2, &limits};
    vkGetPhysicalDeviceProperties2(gpu, &more);
    VkPipelineShaderStageRequiredSubgroupSizeCreateInfo lanes{
        VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_REQUIRED_SUBGROUP_SIZE_CREATE_INFO, nullptr, uint32_t(std::atoi(argv[2]))};
    const bool can_choose = lanes.requiredSubgroupSize >= limits.minSubgroupSize && lanes.requiredSubgroupSize <= limits.maxSubgroupSize;
    VkComputePipelineCreateInfo pipeline_info{VK_STRUCTURE_TYPE_COMPUTE_PIPELINE_CREATE_INFO};
    pipeline_info.stage = {VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_CREATE_INFO, can_choose ? &lanes : nullptr, 0,
                           VK_SHADER_STAGE_COMPUTE_BIT, module, "main", nullptr};
    pipeline_info.layout = layout;
    VkPipeline pipeline;
    CHECK(vkCreateComputePipelines(device, nullptr, 1, &pipeline_info, nullptr, &pipeline));

    uint32_t push[32] = {};
    uint32_t pushed = 0;
    for (char* text = argv[5]; *text && std::strcmp(text, "-") && pushed < 32;) {
        char* end;
        const double value = std::strtod(text, &end);
        if (end == text) return 2;
        if (std::string(text, end).find_first_of(".e") != std::string::npos) {
            const float as_float = float(value);
            std::memcpy(&push[pushed], &as_float, 4);
        } else {
            push[pushed] = uint32_t(int64_t(value));
        }
        ++pushed;
        text = end + (*end == ',');
    }

    VkCommandPoolCreateInfo command_info{VK_STRUCTURE_TYPE_COMMAND_POOL_CREATE_INFO, nullptr,
                                         VK_COMMAND_POOL_CREATE_RESET_COMMAND_BUFFER_BIT, family};
    VkCommandPool command_pool;
    CHECK(vkCreateCommandPool(device, &command_info, nullptr, &command_pool));
    VkCommandBufferAllocateInfo command_allocate{VK_STRUCTURE_TYPE_COMMAND_BUFFER_ALLOCATE_INFO, nullptr, command_pool,
                                                 VK_COMMAND_BUFFER_LEVEL_PRIMARY, 1};
    VkCommandBuffer commands;
    CHECK(vkAllocateCommandBuffers(device, &command_allocate, &commands));
    VkQueryPoolCreateInfo query_info{VK_STRUCTURE_TYPE_QUERY_POOL_CREATE_INFO, nullptr, 0, VK_QUERY_TYPE_TIMESTAMP, 2};
    VkQueryPool queries;
    CHECK(vkCreateQueryPool(device, &query_info, nullptr, &queries));
    VkFenceCreateInfo fence_info{VK_STRUCTURE_TYPE_FENCE_CREATE_INFO};
    VkFence fence;
    CHECK(vkCreateFence(device, &fence_info, nullptr, &fence));

    // Nanoseconds of one dispatch, the mean of `repeats` in a row with a barrier between them.
    auto measure = [&](uint32_t repeats) {
        VkCommandBufferBeginInfo begin{VK_STRUCTURE_TYPE_COMMAND_BUFFER_BEGIN_INFO};
        CHECK(vkBeginCommandBuffer(commands, &begin));
        vkCmdResetQueryPool(commands, queries, 0, 2);
        vkCmdBindPipeline(commands, VK_PIPELINE_BIND_POINT_COMPUTE, pipeline);
        vkCmdBindDescriptorSets(commands, VK_PIPELINE_BIND_POINT_COMPUTE, layout, 0, 1, &set, 0, nullptr);
        vkCmdPushConstants(commands, layout, VK_SHADER_STAGE_COMPUTE_BIT, 0, 128, push);
        vkCmdWriteTimestamp(commands, VK_PIPELINE_STAGE_TOP_OF_PIPE_BIT, queries, 0);
        const VkMemoryBarrier barrier{VK_STRUCTURE_TYPE_MEMORY_BARRIER, nullptr, VK_ACCESS_SHADER_WRITE_BIT,
                                      VK_ACCESS_SHADER_READ_BIT | VK_ACCESS_SHADER_WRITE_BIT};
        for (uint32_t i = 0; i < repeats; ++i) {
            if (i) vkCmdPipelineBarrier(commands, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT,
                                        0, 1, &barrier, 0, nullptr, 0, nullptr);
            vkCmdDispatch(commands, groups[0], groups[1], groups[2]);
        }
        vkCmdWriteTimestamp(commands, VK_PIPELINE_STAGE_BOTTOM_OF_PIPE_BIT, queries, 1);
        // After the second timestamp, so that it is not timed: lets the CPU see what the shader wrote.
        const VkMemoryBarrier visible{VK_STRUCTURE_TYPE_MEMORY_BARRIER, nullptr, VK_ACCESS_SHADER_WRITE_BIT, VK_ACCESS_HOST_READ_BIT};
        vkCmdPipelineBarrier(commands, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT, VK_PIPELINE_STAGE_HOST_BIT, 0, 1, &visible, 0, nullptr, 0, nullptr);
        CHECK(vkEndCommandBuffer(commands));
        VkSubmitInfo submit{VK_STRUCTURE_TYPE_SUBMIT_INFO, nullptr, 0, nullptr, nullptr, 1, &commands};
        CHECK(vkResetFences(device, 1, &fence));
        CHECK(vkQueueSubmit(queue, 1, &submit, fence));
        CHECK(vkWaitForFences(device, 1, &fence, VK_TRUE, 5'000'000'000));
        uint64_t ticks[2];
        CHECK(vkGetQueryPoolResults(device, queries, 0, 2, sizeof ticks, ticks, 8, VK_QUERY_RESULT_64_BIT | VK_QUERY_RESULT_WAIT_BIT));
        return double(ticks[1] - ticks[0]) * properties.properties.limits.timestampPeriod / repeats;
    };

    const double first = measure(1);
    // What the shader wrote the first time, before the repeats change it again.
    std::string shown;
    for (const auto& one : buffers) {
        shown += (shown.empty() ? "" : ",") + std::string("{\"binding\":") + std::to_string(one.binding) + ",\"words\":[";
        for (uint32_t i = 0; i < std::min<uint32_t>(16, uint32_t(one.bytes / 4)); ++i)
            shown += (i ? "," : "") + std::to_string(one.data[i]);
        shown += "]}";
    }
    uint32_t repeats = 1;
    for (const double end = now() + (seconds > 0 ? 0.3 : 0); now() < end;) {
        const double took = std::max(measure(repeats), 50.0);
        repeats = uint32_t(std::clamp(5e6 / took, 1.0, 20000.0));
    }
    std::vector<double> times, clocks;
    if (seconds <= 0) times = {first}, clocks = {clock_mhz()};
    for (const double end = now() + seconds; seconds > 0 && (now() < end || times.size() < 5) && times.size() < 2000;) {
        times.push_back(measure(repeats));
        clocks.push_back(clock_mhz());
    }
    std::sort(times.begin(), times.end());
    std::sort(clocks.begin(), clocks.end());
    std::printf("{\"device\":\"%s\",\"driver\":\"%s\",\"lanes\":%u,\"first_ns\":%.0f,\"median_ns\":%.1f,\"p5_ns\":%.1f,"
                "\"p95_ns\":%.1f,\"samples\":%zu,\"repeats\":%u,\"clock_mhz\":%.0f,\"buffers\":[%s]}\n",
                properties.properties.deviceName, driver.driverInfo, can_choose ? lanes.requiredSubgroupSize : 0, first,
                times[times.size() / 2], times[times.size() / 20], times[times.size() * 19 / 20], times.size(), repeats,
                clocks[clocks.size() / 2], shown.c_str());
    std::fflush(nullptr);
    std::_Exit(0);
}
