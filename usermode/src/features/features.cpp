#include "pch.hpp"

namespace
{
    constexpr int32_t ENTITY_SCAN_MAX = 4096;

    bool contains_token(const std::string_view source, const std::string_view token)
    {
        return source.find(token) != std::string_view::npos;
    }

    bool is_projectile_designer_name(const std::string_view designer_name)
    {
        return designer_name.ends_with("_projectile") || designer_name == "hegrenade" || designer_name == "flashbang";
    }

    bool is_playable_team(const e_team team)
    {
        return team == e_team::t || team == e_team::ct;
    }

    e_team resolve_team(c_cs_player_controller* controller, c_cs_player_pawn* pawn = nullptr)
    {
        if (!controller)
            return e_team::none;

        const auto controller_team = controller->m_iTeamNum();
        if (is_playable_team(controller_team))
            return controller_team;

        if (!pawn)
            pawn = controller->get_player_pawn();

        if (!pawn)
            return controller_team;

        const auto pawn_team = pawn->m_iTeamNum();
        if (is_playable_team(pawn_team))
            return pawn_team;

        return controller_team;
    }
}

bool f::run()
{
    if (!sdk::m_local_controller) return false;

    m_data.clear();

    get_map();
    get_grenades_and_bomb();
    get_player_info();

    const auto local_team = resolve_team(sdk::m_local_controller);
    m_data["m_local_team"] = static_cast<int>(local_team);

    return is_playable_team(local_team);
}

void f::get_map()
{
    std::string map_name = i::m_global_vars ? i::m_global_vars->m_map_name() : "";
    if (map_name.empty() || map_name.find("<empty>") != std::string::npos)
        map_name = "invalid";

    m_data["m_map"] = map_name;

    if (f::features_vars::map_name != map_name)
    {
        f::bomb::update_bomb_dmg_info(map_name);
        f::features_vars::map_name = map_name;
    }
}

void f::get_player_info()
{
    m_data["m_players"] = nlohmann::json::array();

    if (!i::m_game_entity_system) return;

    int32_t found_entities = 0;
    int32_t found_controllers = 0;
    int32_t found_with_pawn = 0;
    int32_t found_playable = 0;
    int32_t logged_names = 0;

    for (int32_t idx = 1; idx < ENTITY_SCAN_MAX; ++idx)
    {
        const auto entity = i::m_game_entity_system->get<c_base_entity*>(idx);
        if (!entity) continue;

        found_entities++;

        const auto class_name = entity->get_schema_class_name();
        const auto identity = entity->m_pEntity();
        const std::string designer_name = identity ? identity->m_designerName() : "";

        // Log first 30 entity names to see what we have
        if (logged_names < 30 && (!class_name.empty() || !designer_name.empty())) {
            LOG_DEBUG("entity[%d] class='%s' designer='%s'", idx, class_name.c_str(), designer_name.c_str());
            logged_names++;
        }

        // Try both class name and designer name to find controllers
        if (!contains_token(class_name, "CCSPlayerController") &&
            designer_name != "cs_player_controller")
            continue;

        found_controllers++;

        auto* controller = reinterpret_cast<c_cs_player_controller*>(entity);
        auto* pawn = controller->get_player_pawn();
        if (!pawn) continue;

        found_with_pawn++;

        if (!is_playable_team(resolve_team(controller, pawn)))
            continue;

        found_playable++;

        if (f::players::get_data(idx, controller, pawn))
        {
            f::players::get_weapons(pawn);
            f::players::get_active_weapon(pawn);
            m_data["m_players"].push_back(m_player_data);
        }
    }

    if (logged_names > 0) {
        LOG_DEBUG("entity scan: total=%d, controllers=%d, with_pawn=%d, playable=%d, added=%zu",
            found_entities, found_controllers, found_with_pawn, found_playable, m_data["m_players"].size());
    }
}

void f::get_grenades_and_bomb()
{
    if (!i::m_game_entity_system) return;

    m_bomb_idx = ENT_ENTRY_MASK;
    f::features_vars::bomb_blow_time = 0.f;
    f::features_vars::bomb_vec = {};

    m_data["m_grenades"] = {
        {"landed", nlohmann::json::array()},
        {"thrown", nlohmann::json::array()}
    };
    m_data["m_thrown_nades"] = nlohmann::json::array();
    m_data["m_dropped_weapons"] = nlohmann::json::array();
    m_data["m_bomb"] = nlohmann::json{};

    auto& landed_grenades = m_data["m_grenades"]["landed"];
    auto& thrown_grenades = m_data["m_grenades"]["thrown"];

    for (int32_t idx = 1; idx < ENTITY_SCAN_MAX; ++idx)
    {
        const auto entity = i::m_game_entity_system->get<c_base_entity*>(idx);
        if (!entity) continue;

        const auto identity = entity->m_pEntity();
        if (!identity) continue;

        const std::string class_name = entity->get_schema_class_name();
        const std::string designer_name = identity->m_designerName();

        if (contains_token(class_name, "C_PlantedC4") || designer_name == "planted_c4")
        {
            auto* planted = reinterpret_cast<c_planted_c4*>(entity);
            f::bomb::get_planted_bomb(planted);
            continue;
        }

        if (contains_token(class_name, "C_C4") || designer_name == "weapon_c4")
        {
            f::bomb::get_carried_bomb(entity);
            continue;
        }

        if (contains_token(class_name, "C_SmokeGrenadeProjectile"))
        {
            auto* smoke = reinterpret_cast<c_smoke_grenade*>(entity);
            if (f::grenades::get_smoke(smoke))
            {
                m_grenade_data["m_idx"] = idx;
                landed_grenades.push_back(m_grenade_data);
            }
            else if (f::grenades::get_thrown(reinterpret_cast<c_base_grenade*>(entity)))
            {
                m_grenade_thrown_data["m_idx"] = idx;
                thrown_grenades.push_back(m_grenade_thrown_data);
            }
            continue;
        }

        if (contains_token(class_name, "C_Inferno"))
        {
            auto* molo = reinterpret_cast<c_molo_grenade*>(entity);
            if (f::grenades::get_molo(molo))
            {
                m_grenade_data["m_idx"] = idx;
                landed_grenades.push_back(m_grenade_data);
            }
            continue;
        }

        if (contains_token(class_name, "GrenadeProjectile") || is_projectile_designer_name(designer_name))
        {
            auto* nade = reinterpret_cast<c_base_grenade*>(entity);
            if (f::grenades::get_thrown(nade))
            {
                m_grenade_thrown_data["m_idx"] = idx;
                thrown_grenades.push_back(m_grenade_thrown_data);
            }
            continue;
        }

        if (f::dropped_weapons::is_weapon(designer_name))
        {
            if (f::dropped_weapons::get_weapon(entity))
            {
                m_dropped_weapon_data["m_idx"] = idx;
                m_data["m_dropped_weapons"].push_back(m_dropped_weapon_data);
            }
        }
    }

    m_data["m_thrown_nades"] = thrown_grenades;
}
