#include "pch.hpp"

#define TICK_INTERVAL 0.015625f
#define TICKS_TO_TIME(t) (TICK_INTERVAL * (t))

bool f::grenades::get_smoke(c_smoke_grenade* smoke)
{
	if (!i::m_global_vars)
		return false;

	const auto begin_tick = smoke->m_nSmokeEffectTickBegin();
	if (begin_tick <= 0)
		return false;

	const auto curtime = i::m_global_vars->m_curtime();
	const auto dis_time = 21.5f - (curtime - TICKS_TO_TIME(begin_tick));
	if (dis_time <= 0.f)
		return false;

	const auto det_pos = smoke->m_vSmokeDetonationPos();
	if (det_pos.is_zero())
		return false;

	m_grenade_data = {
		{"m_type", "smoke"},
		{"m_timeleft", dis_time},
		{"m_x", det_pos.m_x},
		{"m_y", det_pos.m_y}
	};

	return true;
}

bool f::grenades::get_molo(c_molo_grenade* molo)
{
	if (!i::m_global_vars)
		return false;

	const auto begin_tick = molo->m_nFireEffectTickBegin();
	if (begin_tick <= 0)
		return false;

	const auto curtime = i::m_global_vars->m_curtime();
	const auto dis_time = 7.f - (curtime - TICKS_TO_TIME(begin_tick));
	if (dis_time <= 0.f)
		return false;

	const auto vec_origin = molo->get_scene_origin();
	if (vec_origin.is_zero())
		return false;

	auto firePosLocal = nlohmann::json::array();

	const auto fire_burning = molo->m_bFireIsBurning();
	const auto fire_positions = molo->m_firePositions();
	const int fire_count = std::clamp(molo->m_fireCount(), 0, 64);

	for (int idx = 0; idx < fire_count; idx++)
	{
		if (!fire_burning[idx])
			continue;

		firePosLocal.push_back({ fire_positions[idx].m_x, fire_positions[idx].m_y });
	}

	if (firePosLocal.empty())
		return false;

	m_grenade_data = {
		{"m_type", "molo"},
		{"m_timeleft", dis_time},
		{"m_x", vec_origin.m_x},
		{"m_y", vec_origin.m_y},
		{"m_firePositions", std::move(firePosLocal)}
	};

	return true;
}

bool f::grenades::get_thrown(c_base_grenade* nade)
{
	const auto nade_pos = nade->get_scene_origin();
	if (nade_pos.is_zero())
		return false;

	const auto identity = nade->m_pEntity();
	if (!identity)
		return false;

	std::string designer_name = identity->m_designerName();
	if (designer_name.empty())
		return false;

	if (designer_name.ends_with("_projectile"))
		designer_name.erase(designer_name.size() - std::string_view("_projectile").size());

	m_grenade_thrown_data = {
		{"m_type", designer_name},
		{"m_x", nade_pos.m_x},
		{"m_y", nade_pos.m_y}
	};

	return true;
}
