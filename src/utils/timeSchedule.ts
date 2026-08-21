export interface NightModeSchedule {
  isNightTime: boolean;
  isAuto: boolean;
  currentHour: number;
  currentMinute: number;
  timeStringIST: string;
  timeStringLocal: string;
  nextTransitionText: string;
  modeLabel: string;
}

/**
 * Checks if a given Date is within the standard Nagpur Police Night Surveillance Window:
 * Night Mode is active from 21:00 (9:00 PM) to 06:00 (6:00 AM) IST.
 */
export function getNightModeStatus(date: Date = new Date(), isAuto: boolean = true): NightModeSchedule {
  // Compute Indian Standard Time (UTC+5:30)
  const utc = date.getTime() + (date.getTimezoneOffset() * 60000);
  const istDate = new Date(utc + (3600000 * 5.5));

  const istHours = istDate.getHours();
  const istMinutes = istDate.getMinutes();
  const istSeconds = istDate.getSeconds();

  // Night window: 21:00 to 05:59:59 IST
  const isNightTime = istHours >= 21 || istHours < 6;

  const timeStringIST = `${String(istHours).padStart(2, '0')}:${String(istMinutes).padStart(2, '0')}:${String(istSeconds).padStart(2, '0')} IST`;
  const timeStringLocal = date.toLocaleTimeString();

  let nextTransitionText = '';
  if (isNightTime) {
    // Transition to day at 06:00
    let hoursLeft = (6 - istHours + 24) % 24;
    if (istHours < 6) hoursLeft = 6 - istHours;
    let minsLeft = 60 - istMinutes;
    if (minsLeft === 60) minsLeft = 0;
    else hoursLeft -= 1;
    nextTransitionText = `Day Mode in ${hoursLeft}h ${minsLeft}m (06:00 IST)`;
  } else {
    // Transition to night at 21:00
    let hoursLeft = 21 - istHours;
    let minsLeft = 60 - istMinutes;
    if (minsLeft === 60) minsLeft = 0;
    else hoursLeft -= 1;
    nextTransitionText = `Night Mode in ${hoursLeft}h ${minsLeft}m (21:00 IST)`;
  }

  const modeLabel = isNightTime ? 'Night Mode Active (21:00 - 06:00)' : 'Day Mode Active (06:00 - 21:00)';

  return {
    isNightTime,
    isAuto,
    currentHour: istHours,
    currentMinute: istMinutes,
    timeStringIST,
    timeStringLocal,
    nextTransitionText,
    modeLabel
  };
}
