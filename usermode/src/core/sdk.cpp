#include "pch.hpp"

void sdk::update()
{
    static c_cs_player_controller* last_local_controller = nullptr;

    sdk::m_local_controller = c_cs_player_controller::get_local_player_controller();

    if (sdk::m_local_controller != last_local_controller)
    {
        if (!sdk::m_local_controller)
            LOG_DEBUG("sdk::update - local controller is null");
        else
            LOG_DEBUG("sdk::update - local controller acquired");

        last_local_controller = sdk::m_local_controller;
    }
}