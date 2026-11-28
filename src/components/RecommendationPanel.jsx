
import { useMemo } from "react";
import { generateRecommendations } from "../data/recommendationEngine";
import "./RecommendationPanel.css";

const icons = {
  priority: "⚡",
  carbon: "🌿",
  analysis: "📊",
  schedule: "🕒"
};

export default function RecommendationPanel() {
  const recommendations = useMemo(
    () => generateRecommendations(),
    []
  );

  return (
    <section className="recommendation-panel">

      <div className="recommendation-heading">
        <div>
          <span className="recommendation-kicker">
            DECISION SUPPORT
          </span>

          <h3>Energy Recommendations</h3>

          <p>
            Suggestions generated from analysed building
            and time-based energy patterns.
          </p>
        </div>

        <span className="recommendation-count">
          {recommendations.length} Insights
        </span>
      </div>

      <div className="recommendation-list">

        {recommendations.map((item) => (
          <article
            className="recommendation-item"
            key={item.id}
          >
            <div className={`recommendation-icon ${item.type}`}>
              {icons[item.type]}
            </div>

            <div className="recommendation-copy">
              <h4>{item.title}</h4>

              <p>{item.detail}</p>

              <span className="recommendation-metric">
                {item.metric}
              </span>
            </div>
          </article>
        ))}

      </div>

      <p className="recommendation-disclaimer">
        These are analytical suggestions for review.
        They do not represent automated building control
        or guaranteed energy savings.
      </p>

    </section>
  );
}
