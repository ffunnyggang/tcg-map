alter table private.overlay_admin_print_ja_full_bleed_nov25_v1
  drop constraint overlay_admin_print_ja_full_bleed_nov25_v1_reference_id_check,
  add constraint overlay_admin_print_ja_full_bleed_nov25_v1_reference_id_check check (
    reference_id in (
      'm6a-ja-017', 'm6a-ja-025', 'm6a-ja-034', 'm6a-ja-037',
      'm6a-ja-039', 'm6a-ja-018-nov26', 'm6a-ja-019-nov26', 'm6a-ja-037-nov26',
      'm6a-ja-020-nov26', 'm6a-ja-023-nov26', 'm6a-ja-028-nov26', 'm6a-ja-037-nov26b',
      'm6a-ja-028-nov30', 'm6a-ja-037-nov30', 'm6a-ja-017-nov30', 'm6a-ja-017-xmas1130',
      'm6a-ja-018-xmas1130', 'm6a-ja-019-xmas1130', 'm6a-ja-021-xmas1130', 'm6a-ja-022-xmas1130',
      'm6a-ja-023-xmas1130', 'm6a-ja-024-xmas1130', 'm6a-ja-025-xmas1130'
    )
  );
