#include "pch.hpp"
#include <cctype>

namespace
{
    constexpr uintptr_t CLASS_NAME_SCAN_START = 0x00;
    constexpr uintptr_t CLASS_NAME_SCAN_END = 0x1000;

    bool is_probable_pointer(const uintptr_t pointer)
    {
        return pointer > 0x10000 && pointer < 0x00007FFFFFFF0000;
    }

    bool is_probable_class_name(const std::string& name)
    {
        if (name.size() < 3 || name.size() > 96)
            return false;

        if (name[0] != 'C')
            return false;

        for (const char character : name)
        {
            if (std::isalnum(static_cast<unsigned char>(character)) || character == '_' || character == ':')
                continue;

            return false;
        }

        return name.find("Player") != std::string::npos
            || name.find("Grenade") != std::string::npos
            || name.find("Inferno") != std::string::npos
            || name.find("C4") != std::string::npos
            || name.find("Weapon") != std::string::npos
            || name.starts_with("C_")
            || name.starts_with("CCS");
    }

    std::string try_read_class_name(const uintptr_t pointer)
    {
        if (!is_probable_pointer(pointer))
            return {};

        const auto direct_name = m_memory->read_t<std::string>(pointer);
        if (is_probable_class_name(direct_name))
            return direct_name;

        static constexpr std::array<uintptr_t, 4> nested_offsets = { 0x08, 0x10, 0x18, 0x20 };
        for (const auto offset : nested_offsets)
        {
            const auto nested_pointer = m_memory->read_t<uintptr_t>(pointer + offset);
            if (!is_probable_pointer(nested_pointer))
                continue;

            const auto nested_name = m_memory->read_t<std::string>(nested_pointer);
            if (is_probable_class_name(nested_name))
                return nested_name;
        }

        return {};
    }
}

const c_base_handle c_entity_instance::get_ref_e_handle()
{
    const auto entity = m_pEntity();
    if (!entity) return {};
    return c_base_handle(entity->get_entry_idx(), entity->get_serial_number() - (entity->m_flags() & 1));
}

const std::string c_entity_instance::get_schema_class_name()
{
    static std::unordered_map<uintptr_t, std::string> class_name_cache = {};

    const auto entity = m_pEntity();
    if (!entity) return {};

    const auto class_info = entity->m_pClassInfo();
    if (!class_info) return {};

    if (const auto cached = class_name_cache.find(class_info); cached != class_name_cache.end())
        return cached->second;

    std::string resolved_name = {};
    for (uintptr_t offset = CLASS_NAME_SCAN_START; offset < CLASS_NAME_SCAN_END; offset += sizeof(uintptr_t))
    {
        const auto candidate_pointer = m_memory->read_t<uintptr_t>(class_info + offset);
        if (!is_probable_pointer(candidate_pointer))
            continue;

        resolved_name = try_read_class_name(candidate_pointer);
        if (!resolved_name.empty())
            break;
    }

    class_name_cache.emplace(class_info, resolved_name);
    return resolved_name;
}

const std::string c_cs_player_pawn::get_model_name()
{
    const uint32_t model_state_offset = schema::get_offset(fnv1a::hash_const("CSkeletonInstance->m_modelState"));
    const uint32_t model_name_offset = schema::get_offset(fnv1a::hash_const("CModelState->m_ModelName"));

    if (!model_state_offset || !model_name_offset)
        return "unknown";

    const auto game_scene_node = m_pGameSceneNode();
    if (!game_scene_node) return "unknown";

    const auto model_state = m_memory->read_t<uintptr_t>(reinterpret_cast<uintptr_t>(game_scene_node) + model_state_offset);
    if (!model_state) return "unknown";

    const auto model_name_ptr = m_memory->read_t<uintptr_t>(model_state + model_name_offset);
    if (!model_name_ptr) return "unknown";

    const auto model_path = m_memory->read_t<std::string>(model_name_ptr);
    if (model_path.empty()) return "unknown";

    size_t last_slash = model_path.rfind("/");
    size_t last_dot = model_path.rfind(".");
    if (last_slash == std::string::npos || last_dot == std::string::npos)
        return "unknown";

    return model_path.substr(last_slash + 1, last_dot - last_slash - 1);
}

c_cs_player_controller* c_cs_player_controller::get_local_player_controller()
{
    static const auto local_player_controller_address = []
        {
            const auto [client_base, client_size] = m_memory->get_module_info(CLIENT_DLL);
            if (!client_base.has_value()) return static_cast<uintptr_t>(0);

            const auto local_player_pattern = m_memory->find_pattern(CLIENT_DLL, GET_LOCAL_PLAYER_CONTROLLER);
            if (local_player_pattern.has_value())
                return local_player_pattern->rip().as<uintptr_t>();

            const uint32_t offset = i::get_local_player_controller_offset();
            if (offset > 0x10000)
                return client_base.value() + offset;

            return static_cast<uintptr_t>(0);
        }();

    if (!local_player_controller_address) return nullptr;
    return m_memory->read_t<c_cs_player_controller*>(local_player_controller_address);
}

c_cs_player_pawn* c_cs_player_controller::get_player_pawn()
{
    const auto& handle = m_hPawn();
    return i::m_game_entity_system->get<c_cs_player_pawn*>(handle);
}

const int c_cs_player_controller::get_color()
{
    e_colors raw_color = m_iCompTeammateColor();
    if (raw_color == static_cast<e_colors>(-1))
        return 0;
    return static_cast<int>(raw_color);
}

f_vector c_cs_player_controller::get_vec_origin()
{
    const auto pawn = get_player_pawn();
    if (!pawn) return {};

    return pawn->get_scene_origin();
}

f_vector c_base_entity::get_scene_origin()
{
    const auto game_scene_node = m_pGameSceneNode();
    if (!game_scene_node) return {};

    const uint32_t abs_origin_offset = schema::get_offset(fnv1a::hash_const("CGameSceneNode->m_vecAbsOrigin"));
    if (!abs_origin_offset) return {};

    return m_memory->read_t<f_vector>(reinterpret_cast<uintptr_t>(game_scene_node) + abs_origin_offset);
}

c_base_player_weapon* c_base_player_weapon::get(const int32_t idx)
{
    const auto handle = m_memory->read_t<int32_t>(reinterpret_cast<uintptr_t>(this) + idx * 0x4);
    if (handle == -1) return nullptr;

    return i::m_game_entity_system->get<c_base_player_weapon*>(handle & ENT_ENTRY_MASK);
}
