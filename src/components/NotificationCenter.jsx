
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CheckCheck,
  Zap,
  Leaf,
  BarChart3,
  X,
  Check,
} from "lucide-react";
import { buildingEnergyData } from "../data/dashboardData";
import "./NotificationCenter.css";

const STORAGE_KEY = "gdt-read-notifications";

function getReadNotifications() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function generateNotifications() {
  if (!buildingEnergyData?.length) return [];

  const validBuildings = buildingEnergyData.filter(
    (building) =>
      Number.isFinite(Number(building.energy)) &&
      Number(building.energy) >= 0
  );

  if (!validBuildings.length) return [];

  const sortedByEnergy = [...validBuildings].sort(
    (a, b) => Number(b.energy) - Number(a.energy)
  );

  const highestEnergy = sortedByEnergy[0];

  const totalEnergy = validBuildings.reduce(
    (sum, building) => sum + Number(building.energy),
    0
  );

  const topThreeEnergy = sortedByEnergy
    .slice(0, 3)
    .reduce((sum, building) => sum + Number(building.energy), 0);

  const topThreeShare =
    totalEnergy > 0 ? (topThreeEnergy / totalEnergy) * 100 : 0;

  const notifications = [
    {
      id: "highest-energy-consumer",
      title: "Highest Energy Consumer",
      message: `${highestEnergy.name} has the highest recorded energy consumption in the available dataset.`,
      type: "energy",
      icon: Zap,
    },
    {
      id: "energy-concentration",
      title: "Energy Concentration Insight",
      message: `The top three energy-consuming buildings account for ${topThreeShare.toFixed(
        1
      )}% of the recorded building energy.`,
      type: "analytics",
      icon: BarChart3,
    },
  ];

  const carbonBuildings = validBuildings.filter(
    (building) =>
      Number.isFinite(Number(building.co2)) &&
      Number(building.co2) >= 0
  );

  if (carbonBuildings.length) {
    const highestCarbon = [...carbonBuildings].sort(
      (a, b) => Number(b.co2) - Number(a.co2)
    )[0];

    notifications.push({
      id: "largest-carbon-contributor",
      title: "Carbon Emission Insight",
      message: `${highestCarbon.name} has the highest estimated CO₂ contribution in the available dataset.`,
      type: "carbon",
      icon: Leaf,
    });
  }

  return notifications;
}

export default function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);
  const [readIds, setReadIds] = useState(getReadNotifications);
  const containerRef = useRef(null);

  const notifications = useMemo(
    () => generateNotifications(),
    []
  );

  const unreadCount = notifications.filter(
    (notification) => !readIds.includes(notification.id)
  ).length;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(readIds));
  }, [readIds]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const markAsRead = (id) => {
    setReadIds((previous) =>
      previous.includes(id) ? previous : [...previous, id]
    );
  };

  const markAllAsRead = () => {
    setReadIds(notifications.map((notification) => notification.id));
  };

  return (
    <div className="notification-center" ref={containerRef}>
      <button
        className="notification-button"
        type="button"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((previous) => !previous)}
      >
        <Bell size={19} />

        {unreadCount > 0 && (
          <span className="notification-count">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="notification-popover">
          <div className="notification-header">
            <div>
              <h3>Notifications</h3>
              <p>
                {unreadCount > 0
                  ? `${unreadCount} unread insights`
                  : "You're all caught up"}
              </p>
            </div>

            <button
              className="notification-close"
              type="button"
              aria-label="Close notifications"
              onClick={() => setIsOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          {notifications.length > 0 && (
            <div className="notification-actions">
              <button
                type="button"
                onClick={markAllAsRead}
                disabled={unreadCount === 0}
              >
                <CheckCheck size={15} />
                Mark all as read
              </button>
            </div>
          )}

          <div className="notification-list">
            {notifications.length === 0 ? (
              <div className="notification-empty">
                No insights are available yet.
              </div>
            ) : (
              notifications.map((notification) => {
                const Icon = notification.icon;
                const isRead = readIds.includes(notification.id);

                return (
                  <div
                    className={`notification-item ${
                      isRead ? "is-read" : "is-unread"
                    }`}
                    key={notification.id}
                  >
                    <div className={`notification-icon ${notification.type}`}>
                      <Icon size={18} />
                    </div>

                    <div className="notification-content">
                      <div className="notification-title-row">
                        <h4>{notification.title}</h4>
                        {!isRead && (
                          <span className="notification-unread-dot" />
                        )}
                      </div>

                      <p>{notification.message}</p>

                      {!isRead && (
                        <button
                          className="notification-read-button"
                          type="button"
                          onClick={() => markAsRead(notification.id)}
                        >
                          <Check size={14} />
                          Mark as read
                        </button>
                      )}

                      {isRead && (
                        <span className="notification-read-label">
                          <Check size={13} />
                          Read
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="notification-footer">
            Insights are generated from available project data.
          </div>
        </div>
      )}
    </div>
  );
}
