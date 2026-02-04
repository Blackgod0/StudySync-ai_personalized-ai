import { Bell, BellOff, Mail, Clock, Volume2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { useStudyReminders } from "@/hooks/use-study-reminders";
import { cn } from "@/lib/utils";

export function ReminderSettings() {
  const {
    notificationPermission,
    requestNotificationPermission,
    settings,
    updateSettings,
  } = useStudyReminders();

  return (
    <Card variant="elevated">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-primary" />
          Reminder Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Browser Notifications */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Volume2 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <Label className="text-base font-medium">Browser Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Get audio and visual alerts in your browser
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {notificationPermission === "granted" ? (
                <Badge variant="secondary" className="bg-accent/10 text-accent">
                  Enabled
                </Badge>
              ) : notificationPermission === "denied" ? (
                <Badge variant="secondary" className="bg-destructive/10 text-destructive">
                  Blocked
                </Badge>
              ) : (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={requestNotificationPermission}
                >
                  Enable
                </Button>
              )}
              <Switch
                checked={settings.browserReminderEnabled}
                onCheckedChange={(checked) => updateSettings({ browserReminderEnabled: checked })}
                disabled={notificationPermission !== "granted"}
              />
            </div>
          </div>
          {notificationPermission === "denied" && (
            <p className="text-xs text-destructive pl-13">
              Notifications are blocked. Please enable them in your browser settings.
            </p>
          )}
        </div>

        {/* Email Notifications */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Mail className="w-5 h-5 text-primary" />
            </div>
            <div>
              <Label className="text-base font-medium">Email Reminders</Label>
              <p className="text-sm text-muted-foreground">
                Receive reminder emails for study sessions
              </p>
            </div>
          </div>
          <Switch
            checked={settings.emailReminderEnabled}
            onCheckedChange={(checked) => updateSettings({ emailReminderEnabled: checked })}
          />
        </div>

        {/* Reminder Time */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-primary" />
            </div>
            <div>
              <Label className="text-base font-medium">Remind Me Before</Label>
              <p className="text-sm text-muted-foreground">
                How early should we notify you?
              </p>
            </div>
          </div>
          <div className="pl-13 space-y-3">
            <Slider
              value={[settings.reminderMinutesBefore]}
              onValueChange={(value) => updateSettings({ reminderMinutesBefore: value[0] })}
              min={5}
              max={60}
              step={5}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>5 min</span>
              <span className="font-medium text-foreground">
                {settings.reminderMinutesBefore} minutes before
              </span>
              <span>60 min</span>
            </div>
          </div>
        </div>

        {/* Test Notification */}
        {notificationPermission === "granted" && settings.browserReminderEnabled && (
          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={() => {
              new Notification("📚 Test Reminder", {
                body: "This is a test notification. Your reminders are working!",
                icon: "/favicon.ico",
              });
              
              if ("speechSynthesis" in window) {
                const utterance = new SpeechSynthesisUtterance("Test reminder notification");
                utterance.volume = 0.7;
                speechSynthesis.speak(utterance);
              }
            }}
          >
            <Bell className="w-4 h-4" />
            Send Test Notification
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
