-- Fix database function security with proper search path
DROP FUNCTION IF EXISTS public.handle_new_teacher();

CREATE OR REPLACE FUNCTION public.handle_new_teacher()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (
    NEW.id, 
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'Teacher')
  );
  RETURN NEW;
END;
$function$;

-- Create trigger for the function if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'on_teacher_created'
  ) THEN
    CREATE TRIGGER on_teacher_created
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_new_teacher();
  END IF;
END
$$;