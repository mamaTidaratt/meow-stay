\set ON_ERROR_STOP on
insert into owner(name,phone,consent_at) values ('a','0812345678',now());
insert into booking(code,owner_id,room_code,check_in,check_out,total,deposit) values ('A',1,'S1','2027-02-10','2027-02-13',1,1);
insert into booking(code,owner_id,room_code,check_in,check_out,total,deposit) values ('B',1,'S1','2027-02-13','2027-02-14',1,1);
do $$ begin
  insert into booking(code,owner_id,room_code,check_in,check_out,total,deposit) values ('C',1,'S1','2027-02-12','2027-02-15',1,1);
  raise exception 'FAIL: double booking accepted';
exception when exclusion_violation then raise notice 'PASS: double booking rejected'; end $$;
update booking set created_at = now() - interval '25 hours' where code='A';
select expire_holds() as expired;
