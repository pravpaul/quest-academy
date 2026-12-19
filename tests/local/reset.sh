su postgres -c "psql -q -d sb -c \"truncate auth.users cascade; delete from public.feedback; update public.invite_codes set uses=0;\""
