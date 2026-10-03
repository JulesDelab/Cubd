-- Frozen official catalog only. Apply after empty, verified V1 schema.
begin;
insert into public.manufacturers (id,name,slug,created_at) values
('1d60e75f-ad6b-40b5-98c8-b003f2d26fe3','Toyota','toyota','2026-09-28T19:40:44.722+00:00'),
('7ce0c61d-0c32-4172-9541-77a5e40d4b43','BMW','bmw','2026-09-20T16:17:34.27198+00:00'),
('a38940f9-d850-4bf2-aa56-999684b82ea9','Mazda','mazda','2026-09-20T16:17:34.27198+00:00');
insert into public.cars (id,manufacturer_id,model,year,generation,trim,created_at) values
('b482fa13-d310-4d63-8701-c1c0ef845802','7ce0c61d-0c32-4172-9541-77a5e40d4b43','M3',2024,'G80','Competition','2026-09-20T16:17:34.27198+00:00'),
('f19cbb59-ce92-46bf-8874-ea94519a2822','1d60e75f-ad6b-40b5-98c8-b003f2d26fe3','GR86',2024,'ZN8','Premium','2026-09-28T19:40:44.722+00:00'),
('f66488af-a999-4d13-be5a-42b4792b6e7b','a38940f9-d850-4bf2-aa56-999684b82ea9','MX-5 Miata',2024,'ND','Club','2026-09-20T16:17:34.27198+00:00');
commit;
