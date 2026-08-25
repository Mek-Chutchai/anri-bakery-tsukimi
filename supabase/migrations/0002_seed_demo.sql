-- ============================================================================
-- Demo rows, lifted from the SEED array in the design mock, so the moon is not
-- empty on launch day. shape/color/rot are carried over verbatim so the wall
-- matches the approved design.
--
-- Clear them when the real campaign starts:
--   delete from public.messages where is_demo;
-- ============================================================================

insert into public.messages
  (kind, body, nickname, shape, color, rot, submission_id, is_demo, created_at)
values
  ('thanks', 'ขอบคุณทุกโอกาสดีๆ ที่เข้ามาในชีวิต',              'Kwang',  0, 0, -7, gen_random_uuid(), true, now() - interval '13 hours'),
  ('thanks', 'ขอบคุณพ่อแม่ ที่เลี้ยงดูหนูมาอย่างดีเสมอ',            'Mint',   2, 1,  3, gen_random_uuid(), true, now() - interval '12 hours'),
  ('wish',   'ขอให้สอบติดคณะที่หวังไว้ สมใจนะ!',                 'Fah',    1, 1,  5, gen_random_uuid(), true, now() - interval '11 hours'),
  ('wish',   'ขอให้มีความสุขกับทุกๆ วัน และยิ้มเยอะๆ',             'Noon',   4, 3, -6, gen_random_uuid(), true, now() - interval '10 hours'),
  ('thanks', 'ขอบคุณเพื่อนๆ ที่อยู่ด้วยกันในทุกช่วงเวลาค่ะ',           'Beau',   1, 1, -4, gen_random_uuid(), true, now() - interval  '9 hours'),
  ('thanks', 'ขอบคุณตัวเอง ที่ไม่ยอมแพ้และพยายามมาตลอด',          'Pam',    2, 0,  6, gen_random_uuid(), true, now() - interval  '8 hours'),
  ('wish',   'ขอให้ครอบครัวมีแต่รอยยิ้มและความสุข',              'Aom',    0, 2, -3, gen_random_uuid(), true, now() - interval  '7 hours'),
  ('wish',   'ขอให้สุขภาพแข็งแรง แข็งแรงทั้งกายใจในทุกๆ วัน',        'Ploy',   2, 1,  4, gen_random_uuid(), true, now() - interval  '6 hours'),
  ('wish',   'ขอให้ได้ทำในสิ่งที่รัก และมีความสุขกับมัน',             'Bank',   1, 1, -5, gen_random_uuid(), true, now() - interval  '5 hours'),
  ('thanks', 'ขอบคุณคุณครู ที่สอนและให้คำแนะนำดีๆ เสมอมา',         'Gift',   0, 3,  5, gen_random_uuid(), true, now() - interval  '4 hours'),
  ('wish',   'ขอให้เจอแต่สิ่งดีๆ คนดีๆ เข้ามาในชีวิต',               'Bright', 0, 1, -4, gen_random_uuid(), true, now() - interval  '3 hours'),
  ('wish',   'ขอให้ปีนี้เป็นปีที่ดีของตัวเองนะ สู้ๆ นะเรา!',            'Mew',    0, 6,  6, gen_random_uuid(), true, now() - interval  '2 hours'),
  ('thanks', 'ขอบคุณทุกวัน ที่ทำให้เราได้โตขึ้นและแข็งแกร่งขึ้น',        'Wee',    0, 0, -6, gen_random_uuid(), true, now() - interval  '1 hour'),
  -- nickname left null on purpose: the UI renders the "Unknown" fallback.
  ('wish',   'ขอให้ทุกคนที่อ่านนี้ มีความสุขมากๆ นะ!',              null,     2, 3,  4, gen_random_uuid(), true, now() - interval '30 minutes');
