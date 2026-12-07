DROP POLICY "read config" ON public.app_config;

CREATE POLICY "admin reads config"
ON public.app_config
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.get_public_config()
RETURNS TABLE (payment_url text, sales_whatsapp text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT payment_url, sales_whatsapp
  FROM public.app_config
  WHERE id = 1
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.get_public_config() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_public_config() TO authenticated, service_role;