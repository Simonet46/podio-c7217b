-- Bucket público para las placas de redes que arma el conector de Granito
-- (mcp/src/placas). Los nombres llevan una parte al azar y no hay políticas
-- de listado: se puede abrir una placa con su link, pero no ver la lista.
-- Si este bucket no existiera, el Worker lo crea solo en la primera placa.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('redes', 'redes', true, 10485760, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;
