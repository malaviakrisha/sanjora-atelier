select 'table' as kind, relname as name, concat_ws('/', relrowsecurity,relacl,relowner::regrole) as detail
from pg_class where relnamespace = 'app_private'::regnamespace and relkind = 'r'
union all select 'constraint', conname, pg_get_constraintdef(oid)
from pg_constraint where connamespace = 'app_private'::regnamespace
union all select 'index', indexname,indexdef from pg_indexes where schemaname = 'app_private'
union all select 'function', proname, concat_ws('/',proacl,pg_get_functiondef(oid))
from pg_proc where pronamespace in ('api'::regnamespace,'app_private'::regnamespace)
union all select 'trigger', tgname,pg_get_triggerdef(oid) from pg_trigger
where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace='app_private'::regnamespace)
order by 1,2,3;
