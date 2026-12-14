import { useEffect, useRef } from "react";
import { useLang } from "../context/LanguageContext";
import "./FeaturesShowcase.css";
import preApprovalImage from "../assets/Photos/Top Features/PreApproval.png";
import sosImage from "../assets/Photos/Top Features/SOS.png";
import complaintImage from "../assets/Photos/Top Features/complaint.png";
import billPaymentImage from "../assets/Photos/Top Features/Bill_Payment.png";
import parkingImage from "../assets/Photos/Top Features/Parking.png";
import amenitiesBookingImage from "../assets/Photos/Top Features/Amenities_booking.png";
import dailyHelpImage from "../assets/Photos/Top Features/dailyhelp.png";
import parcelImage from "../assets/Photos/Top Features/parcel.png";
import noticeBoardImage from "../assets/Photos/Top Features/Notice_board.png";
import guardAttendanceImage from "../assets/Photos/Top Features/guard_attendance.png";

const features = [
  {
    key: "featCard1",
    title: "QR-Based Visitor Management",
    description: "Approve visitors instantly with secure QR passes and hassle-free gate entry.",
    image: preApprovalImage,
  },
  {
    key: "featCard2",
    title: "Easy Amenities Booking",
    description: "Book society amenities effortlessly with simple slot selection and hassle-free reservations.",
    image: amenitiesBookingImage,
  },
  {
    key: "featCard3",
    title: "Emergency SOS Alerts",
    description: "Send instant emergency alerts to security guards and society management.",
    image: sosImage,
  },
  {
    key: "featCard4",
    title: "Daily Help Management",
    description: "Manage household staff and track their daily attendance with ease.",
    image: dailyHelpImage,
  },
  {
    key: "featCard5",
    title: "GPS-Based Guard Attendance",
    description: "Track security guard attendance with location verification and geofencing.",
    image: guardAttendanceImage,
  },
  {
    key: "featCard6",
    title: "Complaints & Live Chat",
    description: "Raise complaints, track resolutions and communicate through real-time discussions.",
    image: complaintImage,
  },
  {
    key: "featCard7",
    title: "Digital Notice Board",
    description: "Share important announcements, society updates and notifications with residents.",
    image: noticeBoardImage,
  },
  {
    key: "featCard8",
    title: "Smart Parking Management",
    description: "Manage parking slots, vehicle assignments and guest parking efficiently.",
    image: parkingImage,
  },
  {
    key: "featCard9",
    title: "Maintenance Billing & Payments",
    description: "Manage maintenance bills, payment tracking and digital receipts seamlessly.",
    image: billPaymentImage,
  },
  {
    key: "featCard10",
    title: "Resident Parcel Management",
    description: "Record incoming deliveries and notify residents when their parcels arrive.",
    image: parcelImage,
  },
];

function FeatureCard({ title, description, image, exploreLabel }) {
  return (
    <article className="features-showcase-card">
      <div className="features-showcase-visual" aria-hidden="true">
        {image ? <img className="features-showcase-image" src={image} alt="" loading="lazy" /> : null}
      </div>
      <span className="features-showcase-overlay" aria-hidden="true" />
      <div className="features-showcase-card-body">
        <div className="features-showcase-card-head">
          <h3>{title}</h3>
          <button type="button" className="features-showcase-cta" aria-label={title}>
            <span>{exploreLabel}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 17 17 7M9 7h8v8" />
            </svg>
          </button>
        </div>
        <p>{description}</p>
      </div>
    </article>
  );
}

export default function FeaturesShowcase() {
  const { t } = useLang();
  const viewportRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startScroll: 0 });

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;

    const timer = window.setInterval(() => {
      if (dragRef.current.active) return;

      const firstGroup = viewport.querySelector(".features-showcase-group");
      const loopWidth = firstGroup?.offsetWidth || 0;
      if (!loopWidth) return;

      viewport.scrollLeft += 1;
      if (viewport.scrollLeft >= loopWidth) {
        viewport.scrollLeft -= loopWidth;
      }
    }, 16);

    return () => window.clearInterval(timer);
  }, []);

  const onPointerDown = (event) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const loopWidth = viewport.querySelector(".features-showcase-group")?.offsetWidth || 0;
    if (viewport.scrollLeft <= 1 && loopWidth > 0) {
      viewport.scrollLeft += loopWidth;
    }
    dragRef.current = { active: true, startX: event.clientX, startScroll: viewport.scrollLeft };
    viewport.setPointerCapture?.(event.pointerId);
    viewport.classList.add("is-dragging");
  };

  const onPointerMove = (event) => {
    const viewport = viewportRef.current;
    if (!dragRef.current.active || !viewport) return;
    viewport.scrollLeft = dragRef.current.startScroll - (event.clientX - dragRef.current.startX);
    const loopWidth = viewport.querySelector(".features-showcase-group")?.offsetWidth || 0;
    if (loopWidth && viewport.scrollLeft <= 0) {
      viewport.scrollLeft += loopWidth;
      dragRef.current.startScroll += loopWidth;
    }
    if (loopWidth && viewport.scrollLeft >= loopWidth) {
      viewport.scrollLeft -= loopWidth;
      dragRef.current.startScroll -= loopWidth;
    }
  };

  const onPointerUp = (event) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    dragRef.current.active = false;
    const loopWidth = viewport.querySelector(".features-showcase-group")?.offsetWidth || 0;
    if (loopWidth && viewport.scrollLeft <= 0) viewport.scrollLeft += loopWidth;
    if (loopWidth && viewport.scrollLeft >= loopWidth) viewport.scrollLeft -= loopWidth;
    viewport.releasePointerCapture?.(event.pointerId);
    viewport.classList.remove("is-dragging");
  };

  const onScroll = () => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const loopWidth = viewport.querySelector(".features-showcase-group")?.offsetWidth || 0;
    if (loopWidth && viewport.scrollLeft <= 0) viewport.scrollLeft += loopWidth;
    if (loopWidth && viewport.scrollLeft >= loopWidth) viewport.scrollLeft -= loopWidth;
  };

  return (
    <section className="features-showcase" id="features" aria-labelledby="features-showcase-title">
      <div className="features-showcase-heading">
        <div className="features-showcase-eyebrow"><span aria-hidden="true">✦</span> {t("featShowcaseEyebrow") || "SMART COMMUNITY FEATURES"}</div>
        <h2 id="features-showcase-title">{t("featShowcaseTitle") || "Everything Your Community Needs, All in One Place."}</h2>
        <p>{t("featShowcaseSubtitle") || "Discover smarter ways to manage security, amenities, residents and everyday society operations through one connected platform."}</p>
      </div>

      <div
        className="features-showcase-viewport"
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onScroll={onScroll}
      >
        <div className="features-showcase-track">
          {[0, 1].map((groupIndex) => (
            <div className="features-showcase-group" key={`feature-group-${groupIndex}`}>
              {features.map((feature) => (
                <FeatureCard
                  key={`${feature.title}-${groupIndex}`}
                  title={t(`${feature.key}Title`) || feature.title}
                  description={t(`${feature.key}Desc`) || feature.description}
                  image={feature.image}
                  exploreLabel={t("featShowcaseExplore") || "Explore Feature"}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
