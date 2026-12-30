# Voice script (radio voices)
Sides: west (several male + female voices, calm professional; American/British/German-accented English), east (deep, Slavic-accented English if the voice model allows, otherwise low male voices),
rebel (rougher, younger, varied male voices). Plus "command" = the headquarters announcer (one clear voice per side).
Each line: 0.5-2.2 s, original wording, short radio brevity. Write your own lines in this spirit (do not copy lines from commercial games).
Ids and counts per side:
- inf_select x8, inf_move x8, inf_attack x8, inf_cover x4, inf_dig x5, inf_build x4, inf_garrison x4, inf_retreat x4
- inf_contact x6 (spotted enemy), inf_suppressed x5, inf_mandown x5, inf_medic x4 (wounded man calling), inf_grenade x4 (throwing), inf_incoming x4, inf_ammo x3, inf_kill x4, inf_reload x3
- mg_select x3, at_select x3, at_fire x4, sniper_select x4, mortar_select x3, mortar_fire x4, engineer_select x4, medic_select x4, recon_select x3, drone_launch x4, sf_select x4
- tank_select x6, tank_move x5, tank_attack x5, tank_hit x4, apc_select x4, arty_select x4, arty_fire x4, heli_select x5, heli_move x4, heli_attack x4, truck_select x4, digger_select x4
- command: unit_ready x2, building_done x2, no_supply x2, no_manpower x1, no_ammo x1, base_attacked x2, unit_lost x2, flag_captured x2, flag_lost x2, fob_done x1, fob_lost x2, enemy_armor x2, enemy_air x2, enemy_drone x2, enemy_arty x2,
  strike_inbound x3, reinforcements x2, supply_dropped x2, tickets_low x2, wave_incoming x2, research_done x1, victory x2, defeat x2, battle_start x3
