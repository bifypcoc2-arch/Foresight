#include "pch.hpp"

int cfg::setup(config_data_t& config_data)
{
    std::ifstream file("config.json");
    if (!file.is_open())
    {
        std::ofstream example_config("config.json");
        example_config << std::format("{}", R"({
    "m_use_localhost": true,
    "m_local_ip": "192.168.x.x",
    "m_public_ip": "x.x.x.x",
    "debug": false
})");
        LOG_WARNING("Couldn't open config.json file, please check files and configure it.");
        return 1;
    }

    nlohmann::json parsed_data = {};
    try
    {
        file >> parsed_data;
    }
    catch (...)
    {
        LOG_WARNING("Failed to parse config.json, please check syntax.");
        return 2;
    }

    if (!parsed_data.is_object())
    {
        LOG_WARNING("Failed to deserialize config.json.");
        return 3;
    }

    config_data.m_use_localhost = parsed_data.value("m_use_localhost", true);
    config_data.m_local_ip = parsed_data.value("m_local_ip", std::string("192.168.x.x"));
    config_data.m_public_ip = parsed_data.value("m_public_ip", std::string("x.x.x.x"));
    config_data.m_debug = parsed_data.value("debug", parsed_data.value("m_debug", false));

    return 0;
}