#include "pch.hpp"

bool f::dropped_weapons::is_weapon(const std::string_view weapon_name)
{
	if (weapon_name.size() < 8 || weapon_name.size() > 32)
		return false;

	return weapon_name.starts_with("weapon_");
}

bool f::dropped_weapons::get_weapon(c_base_entity* weapon)
{
	const auto owner_handle = weapon->m_hOwnerEntity();
	if (owner_handle.is_valid())
		return false;

	const auto vec_origin = weapon->get_scene_origin();
	if (vec_origin.is_zero())
		return false;

	const auto base_weapon = reinterpret_cast<c_base_player_weapon*>(weapon);
	const auto weapon_data = base_weapon->m_WeaponData();
	if (!weapon_data)
		return false;

	std::string weapon_name = weapon_data->m_szName();
	if (!is_weapon(weapon_name))
		return false;

	weapon_name.erase(0, std::string_view("weapon_").size());

	m_dropped_weapon_data = {
		{"m_name", weapon_name},
		{"m_x", vec_origin.m_x},
		{"m_y", vec_origin.m_y}
	};

	return true;
}
