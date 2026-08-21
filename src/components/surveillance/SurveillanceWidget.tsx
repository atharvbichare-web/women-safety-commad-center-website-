import React, { useEffect, useState } from 'react';
import { surveillanceApi } from '../../services/surveillanceApi';
import { SurveillanceAlert, PatrolUnit } from '../../types';
import { RiskHud } from './RiskHud';

interface SurveillanceWidgetProps {
  patrolUnits?: PatrolUnit[];
  onOpenSurveillanceTab?: () => void;
}

export const SurveillanceWidget: React.FC<SurveillanceWidgetProps> = ({
  patrolUnits = [],
  onOpenSurveillanceTab
}) => {
  const [alerts, setAlerts] = useState<SurveillanceAlert[]>([]);
  const [online, setOnline] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    surveillanceApi
      .getSurveillanceAlerts()
      .then((data) => {
        if (mounted) {
          setAlerts(data);
          setOnline(true);
        }
      })
      .catch(() => mounted && setOnline(false));

    const unsubscribe = surveillanceApi.on('SURVEILLANCE_ALERT', (alert: SurveillanceAlert) => {
      setAlerts((current) => [alert, ...current.filter((item) => item.id !== alert.id)]);
      setOnline(true);
    });

    const unsubscribeUpdate = surveillanceApi.on('SURVEILLANCE_ALERT_UPDATED', (alert: SurveillanceAlert) => {
      setAlerts((current) => [alert, ...current.filter((item) => item.id !== alert.id)]);
    });

    return () => {
      mounted = false;
      unsubscribe();
      unsubscribeUpdate();
    };
  }, []);

  return (
    <RiskHud
      alerts={alerts}
      online={online}
      patrolUnits={patrolUnits}
      onOpenSurveillanceTab={onOpenSurveillanceTab}
    />
  );
};
