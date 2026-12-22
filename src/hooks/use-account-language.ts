import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n/language-context";

const SYNC_DELAY_MS = 800;

/**
 * Keeps the language chosen in the app on the person's account, so the emails
 * the account receives can be written in the same language.
 */
export function useAccountLanguage() {
  const { language } = useI18n();

  useEffect(() => {
    let timer: number | undefined;
    const sync = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user || user.user_metadata["language"] === language) return;
      const { error } = await supabase.auth.updateUser({ data: { language } });
      if (error) console.error("Could not save the account language", error);
    };
    // The stored choice is read just after the first paint; waiting avoids saving the default first.
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void sync(), SYNC_DELAY_MS);
    };
    schedule();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") schedule();
    });
    return () => {
      window.clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, [language]);
}
