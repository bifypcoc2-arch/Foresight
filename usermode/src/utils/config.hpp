#pragma once

struct config_data_t
{
    bool m_use_localhost = true;
    std::string m_local_ip = "192.168.x.x";
    std::string m_public_ip = "x.x.x.x";
    bool m_debug = false;
};

namespace cfg
{
    int setup(config_data_t& config_data);
}