import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bot, X, MessageSquare, Loader2, Check, Sparkles } from "lucide-react";
import { useTravelContext } from "../contexts/TravelContext";

interface ChatMessage {
    role: "user" | "assistant";
    content: string;
    widget?: "flights" | "trains" | "buses";
}

export default function AIChat() {
    const { state, updateState } = useTravelContext();
    const [message, setMessage] = useState("");
    const [minimized, setMinimized] = useState(true); // Default to floating icon

    const [loading, setLoading] = useState(false);

    const [pendingApproval, setPendingApproval] = useState(false);
    const [pendingProposal, setPendingProposal] = useState<any>(null);
    const [showComparisonModal, setShowComparisonModal] = useState(false);
    const [autoSubmitPrompt, setAutoSubmitPrompt] = useState<string | null>(null);

    const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
        {
            role: "assistant",
            content: "Hi 👋 I'm your MAVRIX AI Travel Copilot.",
        },
    ]);

    const messagesEndRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth",
        });
    }, [chatHistory]);

    useEffect(() => {
        const handleOpenChat = (e: Event) => {
            const customEvent = e as CustomEvent;
            setMinimized(false);
            if (customEvent.detail?.prompt) {
                setAutoSubmitPrompt(customEvent.detail.prompt);
            }
        };
        window.addEventListener("openAIChat", handleOpenChat);
        return () => window.removeEventListener("openAIChat", handleOpenChat);
    }, []);

    const handleSendPrompt = async (text: string) => {
        setChatHistory((prev) => [
            ...prev,
            {
                role: "user",
                content: text,
            },
        ]);
        
        const lowerText = text.toLowerCase();
        const isTransportSearch = lowerText.includes("best value travel") || lowerText.includes("fastest travel") || lowerText.includes("cheapest flight") || lowerText.includes("flight options");
        
        if (isTransportSearch) {
            setLoading(true);
            setTimeout(() => {
                setLoading(false);
                const sortPref = lowerText.includes("fastest") ? "fastest" : (lowerText.includes("cheapest") || lowerText.includes("best value")) ? "cheapest" : "none";
                setChatHistory((prev) => [
                    ...prev,
                    {
                        role: "assistant",
                        content: `✅ I have loaded the best ${state.transportType || 'transport'} options for you in the Book Trip section.`,
                    },
                ]);
                window.dispatchEvent(new CustomEvent("triggerBookingSearch", { detail: { sort: sortPref } }));
            }, 800);
            return;
        }

        setLoading(true);
        try {
            const res = await fetch("http://127.0.0.1:8000/api/copilot/chat", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    message: text,
                    session_id: "user-123",
                    context: state
                }),
            });

            const data = await res.json();

            if (data?.response?.action === "awaiting_confirmation") {
                setPendingApproval(true);
                // Fetch the pending proposal details for before/after comparison
                try {
                    const proposalRes = await fetch("http://127.0.0.1:8000/api/pending-replan/user-123");
                    const proposalData = await proposalRes.json();
                    if (proposalData.success) {
                        setPendingProposal(proposalData.pending);
                    }
                } catch (err) {
                    console.error("Failed to fetch pending proposal", err);
                }
            }
            if (data?.response?.action === "undo" || data?.response?.action === "redo") {
                window.dispatchEvent(new CustomEvent("itineraryUpdated"));
            }

            const aiMessage =
                data?.response?.message || "No response from copilot.";

            setChatHistory((prev) => [
                ...prev,
                {
                    role: "assistant",
                    content: aiMessage,
                },
            ]);
        } catch (error) {
            setChatHistory((prev) => [
                ...prev,
                {
                    role: "assistant",
                    content: "Backend connection failed.",
                },
            ]);
        } finally {
            setLoading(false);
            setMessage("");
        }
    };

    useEffect(() => {
        if (autoSubmitPrompt) {
            handleSendPrompt(autoSubmitPrompt);
            setAutoSubmitPrompt(null);
        }
    }, [autoSubmitPrompt]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!message.trim()) return;
        const userMessage = message;
        setMessage("");
        await handleSendPrompt(userMessage);
    };

    const approveChanges = async () => {
        try {
            await fetch("http://127.0.0.1:8000/api/confirm-replan", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ session_id: "user-123" }),
            });

            if (pendingProposal?.context_updates) {
                const updates = { ...pendingProposal.context_updates };
                if (typeof updates.budget === 'string' && updates.budget !== "") updates.budget = parseInt(updates.budget.replace(/\D/g, '')) || 0;
                if (typeof updates.travelers === 'string' && updates.travelers !== "") updates.travelers = parseInt(updates.travelers) || 1;
                Object.keys(updates).forEach(key => {
                    if (updates[key] === null || updates[key] === undefined || updates[key] === "" || String(updates[key]).includes("optional")) {
                        delete updates[key];
                    }
                });
                if (Object.keys(updates).length > 0) {
                    updateState(updates);
                }
            }

            window.dispatchEvent(new CustomEvent("itineraryUpdated"));

            setPendingApproval(false);
            setPendingProposal(null);

            setChatHistory((prev) => [
                ...prev,
                {
                    role: "assistant",
                    content: "✅ Itinerary has been successfully updated! Check your planner.",
                },
            ]);
        } catch {
            setChatHistory((prev) => [
                ...prev,
                {
                    role: "assistant",
                    content: "❌ Failed to update itinerary.",
                },
            ]);
        }
    };

    const rejectChanges = async () => {
        try {
            await fetch("http://127.0.0.1:8000/api/cancel-replan", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ session_id: "user-123" }),
            });

            setPendingApproval(false);
            setPendingProposal(null);

            setChatHistory((prev) => [
                ...prev,
                {
                    role: "assistant",
                    content: "❌ Itinerary change cancelled.",
                },
            ]);
        } catch {}
    };

    const handleQuickAction = async (actionPath: string, messageText: string) => {
        setLoading(true);
        try {
            const res = await fetch(`http://127.0.0.1:8000${actionPath}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ session_id: "user-123" }),
            });
            const data = await res.json();
            
            if (data.success) {
                window.dispatchEvent(new CustomEvent("itineraryUpdated"));
            }
            
            setChatHistory((prev) => [
                ...prev,
                {
                    role: "user",
                    content: messageText
                },
                {
                    role: "assistant",
                    content: data.message,
                },
            ]);
        } catch (error) {
            console.error("Quick action failed", error);
        } finally {
            setLoading(false);
        }
    };

    if (minimized) {
        return createPortal(
            <button
                onClick={() => setMinimized(false)}
                className="hover:scale-105 transition-transform duration-200"
                style={{
                    position: "fixed",
                    bottom: "24px",
                    right: "24px",
                    width: "64px",
                    height: "64px",
                    borderRadius: "32px",
                    background: "linear-gradient(135deg,#2563eb,#7c3aed)",
                    color: "white",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 10px 25px rgba(37, 99, 235, 0.4)",
                    border: "none",
                    cursor: "pointer",
                    zIndex: 99999,
                }}
            >
                <Sparkles size={28} />
            </button>,
            document.body
        );
    }
    const groupActivitiesByDay = (activitiesList: any[], maxDays: number) => {
        const grouped: { [dayKey: string]: any[] } = {};
        for (let d = 1; d <= maxDays; d++) {
            grouped[`day${d}`] = [];
        }
        if (Array.isArray(activitiesList)) {
            activitiesList.forEach((act, index) => {
                const dayNum = act.day || (index % maxDays) + 1;
                const dayKey = `day${dayNum}`;
                if (!grouped[dayKey]) {
                    grouped[dayKey] = [];
                }
                grouped[dayKey].push(act);
            });
        }
        return grouped;
    };

    const renderComparisonModal = () => {
        if (!showComparisonModal || !state.itinerary || !pendingProposal) return null;

        const currentMood = state.mood || "explorer";
        const numDays = state.numDays || 3;
        
        // 1. Get current plan (day-grouped)
        const currentPlanGrouped = state.itinerary?.[currentMood] || {};
        
        // 2. Get proposed plan (flat list) and group it
        const proposedPlanGrouped = groupActivitiesByDay(pendingProposal.updated_plan, numDays);
        
        // Helper to check if activity exists anywhere in a grouped plan
        const existsAnywhere = (activity: any, groupedPlan: any) => {
            for (const dayKey in groupedPlan) {
                const dayObj = groupedPlan[dayKey];
                const list = Array.isArray(dayObj) ? dayObj : (dayObj?.activities || []);
                if (list.some((a: any) => a.title?.toLowerCase() === activity.title?.toLowerCase())) {
                    return dayKey;
                }
            }
            return null;
        };

        const dayKeys = Array.from({ length: numDays }, (_, i) => `day${i + 1}`);

        return createPortal(
            <div style={{
                position: "fixed",
                top: 0,
                left: 0,
                width: "100vw",
                height: "100vh",
                background: "rgba(15, 23, 42, 0.75)",
                backdropFilter: "blur(12px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 999999,
                fontFamily: "Inter, sans-serif"
            }}>
                <div style={{
                    background: "white",
                    width: "min(95vw, 900px)",
                    height: "min(90vh, 750px)",
                    borderRadius: "24px",
                    boxShadow: "0 25px 50px rgba(0, 0, 0, 0.25)",
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column"
                }}>
                    {/* Header */}
                    <div style={{
                        padding: "20px 28px",
                        background: "linear-gradient(135deg, #1e1b4b, #311042)",
                        color: "white",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center"
                    }}>
                        <div>
                            <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Review Proposed Changes</h2>
                            <p style={{ margin: "4px 0 0 0", fontSize: "13px", opacity: 0.8 }}>
                                Comparing current plan to the new AI proposal
                            </p>
                        </div>
                        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                            <button onClick={rejectChanges} style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.2)", background: "transparent", color: "white", cursor: "pointer", fontWeight: 500 }}>Reject</button>
                            <button onClick={approveChanges} style={{ padding: "8px 16px", borderRadius: "8px", border: "none", background: "#4f46e5", color: "white", cursor: "pointer", fontWeight: 500, display: "flex", alignItems: "center", gap: "6px" }}>
                                <Check size={16}/> Apply Changes
                            </button>
                            <button 
                                onClick={() => setShowComparisonModal(false)}
                                style={{
                                    background: "rgba(255,255,255,0.15)",
                                    border: "none",
                                    color: "white",
                                    width: "36px",
                                    height: "36px",
                                    borderRadius: "18px",
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    marginLeft: "12px"
                                }}
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>

                    {/* Metadata Header */}
                    <div style={{
                        padding: "12px 28px",
                        background: "#f8fafc",
                        borderBottom: "1px solid #e2e8f0",
                        display: "flex",
                        gap: "24px",
                        fontSize: "14px",
                        color: "#475569"
                    }}>
                        {pendingProposal.location && (
                            <span>📍 Destination: <strong>{pendingProposal.location}</strong></span>
                        )}
                        {pendingProposal.budget && (
                            <span>💰 Proposed Budget: <strong>{pendingProposal.budget} INR</strong></span>
                        )}
                        {pendingProposal.mood && (
                            <span>🎭 Mood: <strong>{pendingProposal.mood}</strong></span>
                        )}
                    </div>

                    {/* Body */}
                    <div style={{ flex: 1, overflowY: "auto", padding: "28px" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
                            {dayKeys.map(dayKey => {
                                const dayNum = dayKey.replace("day", "");
                                const currentDay = currentPlanGrouped[dayKey] || { activities: [] };
                                const proposedDayActivities = proposedPlanGrouped[dayKey] || [];
                                
                                return (
                                    <div key={dayKey} style={{ borderBottom: "1px solid #f1f5f9", paddingBottom: "24px" }}>
                                        <h3 style={{ margin: "0 0 16px 0", fontSize: "16px", fontWeight: 700, color: "#1e293b", display: "flex", alignItems: "center", gap: "8px" }}>
                                            <span style={{ background: "#4f46e5", color: "white", width: "24px", height: "24px", borderRadius: "12px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: 600 }}>
                                                {dayNum}
                                            </span>
                                            Day {dayNum}
                                        </h3>
                                        
                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                                            {/* Current Plan Column */}
                                            <div style={{ background: "#f8fafc", borderRadius: "16px", padding: "16px", border: "1px solid #e2e8f0" }}>
                                                <h4 style={{ margin: "0 0 12px 0", fontSize: "13px", fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Current Activities</h4>
                                                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                                    {currentDay.activities.length === 0 ? (
                                                        <div style={{ fontSize: "13px", color: "#94a3b8", fontStyle: "italic", textAlign: "center", padding: "12px" }}>No activities</div>
                                                    ) : (
                                                        currentDay.activities.map((act: any, idx: number) => {
                                                            // Determine if removed or moved
                                                            const isStillHere = proposedDayActivities.some((pa: any) => pa.title?.toLowerCase() === act.title?.toLowerCase());
                                                            const movedToDay = !isStillHere ? existsAnywhere(act, proposedPlanGrouped) : null;
                                                            
                                                            let cardStyle: React.CSSProperties = {
                                                                background: "white",
                                                                padding: "10px 12px",
                                                                borderRadius: "10px",
                                                                border: "1px solid #e2e8f0",
                                                                fontSize: "13px"
                                                            };
                                                            let badgeText = "";
                                                            let badgeColor = "";
                                                            
                                                            if (!isStillHere) {
                                                                if (movedToDay) {
                                                                    cardStyle.borderColor = "#fef08a";
                                                                    cardStyle.background = "#fefcbf";
                                                                    badgeText = `Moved to Day ${movedToDay.replace("day", "")}`;
                                                                    badgeColor = "#854d0e";
                                                                } else {
                                                                    cardStyle.borderColor = "#fca5a5";
                                                                    cardStyle.background = "#fef2f2";
                                                                    cardStyle.textDecoration = "line-through";
                                                                    cardStyle.color = "#94a3b8";
                                                                    badgeText = "Removed";
                                                                    badgeColor = "#991b1b";
                                                                }
                                                            }
                                                            
                                                            return (
                                                                <div key={idx} style={cardStyle}>
                                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
                                                                        <span style={{ fontWeight: 600 }}>{act.time} - {act.title}</span>
                                                                        {badgeText && (
                                                                            <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "8px", background: "rgba(0,0,0,0.05)", color: badgeColor, fontWeight: 700 }}>
                                                                                {badgeText}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
                                                                        📍 {act.location} | 💰 {act.price > 0 ? `₹${act.price}` : "Free"}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })
                                                    )}
                                                </div>
                                            </div>

                                            {/* Proposed Plan Column */}
                                            <div style={{ background: "#f8fafc", borderRadius: "16px", padding: "16px", border: "1px solid #e2e8f0" }}>
                                                <h4 style={{ margin: "0 0 12px 0", fontSize: "13px", fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Proposed Activities</h4>
                                                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                                    {proposedDayActivities.length === 0 ? (
                                                        <div style={{ fontSize: "13px", color: "#94a3b8", fontStyle: "italic", textAlign: "center", padding: "12px" }}>No activities proposed</div>
                                                    ) : (
                                                        proposedDayActivities.map((act: any, idx: number) => {
                                                            // Determine if added or moved from somewhere else
                                                            const wasHere = currentDay.activities.some((ca: any) => ca.title?.toLowerCase() === act.title?.toLowerCase());
                                                            const movedFromDay = !wasHere ? existsAnywhere(act, currentPlanGrouped) : null;
                                                            
                                                            let cardStyle: React.CSSProperties = {
                                                                background: "white",
                                                                padding: "10px 12px",
                                                                borderRadius: "10px",
                                                                border: "1px solid #e2e8f0",
                                                                fontSize: "13px"
                                                            };
                                                            let badgeText = "";
                                                            let badgeColor = "";
                                                            
                                                            if (!wasHere) {
                                                                if (movedFromDay) {
                                                                    cardStyle.borderColor = "#fef08a";
                                                                    cardStyle.background = "#fefcbf";
                                                                    badgeText = `Moved from Day ${movedFromDay.replace("day", "")}`;
                                                                    badgeColor = "#854d0e";
                                                                } else {
                                                                    cardStyle.borderColor = "#86efac";
                                                                    cardStyle.background = "#f0fdf4";
                                                                    badgeText = "Added";
                                                                    badgeColor = "#166534";
                                                                }
                                                            }
                                                            
                                                            return (
                                                                <div key={idx} style={cardStyle}>
                                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
                                                                        <span style={{ fontWeight: 600 }}>{act.time} - {act.title}</span>
                                                                        {badgeText && (
                                                                            <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "8px", background: "rgba(0,0,0,0.05)", color: badgeColor, fontWeight: 700 }}>
                                                                                {badgeText}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
                                                                        📍 {act.location} | 💰 {act.price > 0 ? `₹${act.price}` : "Free"}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div style={{
                        padding: "20px 28px",
                        background: "#f8fafc",
                        borderTop: "1px solid #e2e8f0",
                        display: "flex",
                        justifyContent: "end",
                        gap: "12px"
                    }}>
                        <button
                            onClick={() => setShowComparisonModal(false)}
                            style={{
                                background: "white",
                                border: "1px solid #cbd5e1",
                                color: "#334155",
                                padding: "10px 20px",
                                borderRadius: "12px",
                                cursor: "pointer",
                                fontSize: "14px",
                                fontWeight: 600
                            }}
                        >
                            Close Preview
                        </button>
                        <button
                            onClick={() => {
                                approveChanges();
                                setShowComparisonModal(false);
                            }}
                            style={{
                                background: "#10b981",
                                border: "none",
                                color: "white",
                                padding: "10px 24px",
                                borderRadius: "12px",
                                cursor: "pointer",
                                fontSize: "14px",
                                fontWeight: 600,
                                boxShadow: "0 4px 12px rgba(16, 185, 129, 0.25)"
                            }}
                        >
                            Approve & Apply
                        </button>
                    </div>
                </div>
            </div>,
            document.body
        );
    };

    return createPortal(
        <div
            style={{
                position: "fixed",
                bottom: "24px",
                right: "24px",
                width: "min(95vw, 420px)",
                height: "min(85vh, 720px)",
                background: "rgba(255,255,255,0.95)",
                backdropFilter: "blur(16px)",
                borderRadius: "24px",
                boxShadow: "0 15px 50px rgba(0,0,0,0.15)",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                zIndex: 99999,
                border: "1px solid rgba(255,255,255,0.2)"
            }}
        >
            <div
                style={{
                    padding: "18px 24px",
                    background: "linear-gradient(135deg,#2563eb,#7c3aed)",
                    color: "white",
                    fontWeight: 700,
                    fontSize: "18px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                }}
            >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <Bot size={22} />
                    <span>AI Copilot</span>
                </div>

                <button
                    onClick={() => setMinimized(true)}
                    style={{
                        background: "rgba(255,255,255,0.2)",
                        border: "none",
                        color: "white",
                        width: "32px",
                        height: "32px",
                        borderRadius: "16px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                    }}
                >
                    <X size={18} />
                </button>
            </div>

            <>
                    {state.destination && (
                        <div style={{ background: "#eef2ff", padding: "12px 16px", fontSize: "12px", borderBottom: "1px solid #e0e7ff", display: "flex", flexWrap: "wrap", gap: "8px", color: "#4f46e5", alignItems: "center" }}>
                            <span style={{ fontWeight: 600 }}>📍 {state.destination}</span>
                            <span>|</span>
                            <span>📅 {state.departureDate}{state.returnDate ? ` - ${state.returnDate}` : ''}</span>
                            <span>|</span>
                            <span>💰 ₹{state.budget}</span>
                            <span>|</span>
                            <span>👥 {state.travelers} Travelers</span>
                            <span>|</span>
                            <span>✈️ {state.transportType === 'flights' ? 'Flight' : state.transportType === 'trains' ? 'Train' : state.transportType === 'buses' ? 'Bus' : 'Transport'}</span>
                        </div>
                    )}
                    <div
                        style={{
                            flex: 1,
                            overflowY: "auto",
                            padding: "16px",
                            background: "#f8fafc",
                            display: "flex",
                            flexDirection: "column",
                            gap: "12px",
                        }}
                    >
                        {chatHistory.map((msg, idx) => (
                            <div
                                key={idx}
                                style={{
                                    alignSelf:
                                        msg.role === "user"
                                            ? "flex-end"
                                            : "flex-start",
                                    background:
                                        msg.role === "user"
                                            ? "linear-gradient(135deg,#3b82f6,#8b5cf6)"
                                            : "white",
                                    color:
                                        msg.role === "user"
                                            ? "white"
                                            : "#1e293b",
                                    padding: "12px 16px",
                                    borderRadius:
                                        msg.role === "user"
                                            ? "18px 18px 4px 18px"
                                            : "18px 18px 18px 4px",
                                    maxWidth: "85%",
                                    boxShadow:
                                        "0 4px 12px rgba(0,0,0,0.05)",
                                    fontSize: "14px",
                                    lineHeight: "1.5",
                                    border:
                                        msg.role === "assistant"
                                            ? "1px solid #e2e8f0"
                                            : "none",
                                    wordBreak: "break-word",
                                    overflowWrap: "anywhere",
                                }}
                            >
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm]}
                                    components={{
                                        h1: ({node, ...props}) => <h1 style={{ fontSize: "16px", fontWeight: "bold", margin: "12px 0 6px 0", color: msg.role === "user" ? "white" : "#0f172a" }} {...props} />,
                                        h2: ({node, ...props}) => <h2 style={{ fontSize: "15px", fontWeight: "bold", margin: "12px 0 6px 0", color: msg.role === "user" ? "white" : "#1e293b" }} {...props} />,
                                        h3: ({node, ...props}) => <h3 style={{ fontSize: "14px", fontWeight: "bold", margin: "12px 0 6px 0", color: msg.role === "user" ? "white" : "#334155" }} {...props} />,
                                        h4: ({node, ...props}) => <h4 style={{ fontSize: "13px", fontWeight: "bold", margin: "10px 0 4px 0", color: msg.role === "user" ? "white" : "#475569" }} {...props} />,
                                        p: ({node, ...props}) => <p style={{ margin: "0 0 8px 0" }} {...props} />,
                                        ul: ({node, ...props}) => <ul style={{ listStyleType: "disc", paddingLeft: "20px", margin: "0 0 8px 0" }} {...props} />,
                                        ol: ({node, ...props}) => <ol style={{ listStyleType: "decimal", paddingLeft: "20px", margin: "0 0 8px 0" }} {...props} />,
                                        li: ({node, ...props}) => <li style={{ margin: "0 0 4px 0" }} {...props} />,
                                        strong: ({node, ...props}) => <strong style={{ fontWeight: 600, color: msg.role === "user" ? "white" : "#0f172a" }} {...props} />,
                                        table: ({node, ...props}) => <div style={{ overflowX: "auto", margin: "8px 0" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }} {...props} /></div>,
                                        th: ({node, ...props}) => <th style={{ border: "1px solid #cbd5e1", padding: "6px 8px", background: "#f1f5f9", fontWeight: 600, color: "#1e293b" }} {...props} />,
                                        td: ({node, ...props}) => <td style={{ border: "1px solid #cbd5e1", padding: "6px 8px", color: "#334155" }} {...props} />,
                                        a: ({node, ...props}) => <a style={{ color: msg.role === "user" ? "#93c5fd" : "#2563eb", textDecoration: "underline" }} target="_blank" rel="noopener noreferrer" {...props} />,
                                        blockquote: ({node, ...props}) => <blockquote style={{ borderLeft: "4px solid #cbd5e1", paddingLeft: "12px", color: msg.role === "user" ? "#e2e8f0" : "#64748b", margin: "8px 0", fontStyle: "italic" }} {...props} />
                                    }}
                                >
                                    {msg.content}
                                </ReactMarkdown>
                            </div>
                        ))}

                        {loading && (
                            <div
                                style={{
                                    alignSelf: "flex-start",
                                    background: "white",
                                    padding: "12px 16px",
                                    borderRadius: "18px 18px 18px 4px",
                                    boxShadow:
                                        "0 4px 12px rgba(0,0,0,0.05)",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    color: "#64748b",
                                    fontSize: "14px",
                                    border: "1px solid #e2e8f0",
                                }}
                            >
                                <Loader2
                                    size={16}
                                    style={{
                                        animation:
                                            "spin 1s linear infinite",
                                    }}
                                />
                                Thinking...
                            </div>
                        )}

                        {pendingApproval && !loading && (
                            <div
                                style={{
                                    display: "flex",
                                    flexWrap: "wrap",
                                    gap: "8px",
                                    marginTop: "8px",
                                    alignSelf: "flex-start",
                                }}
                            >
                                <button
                                    onClick={approveChanges}
                                    style={{
                                        background: "#10b981",
                                        color: "white",
                                        border: "none",
                                        padding: "8px 14px",
                                        borderRadius: "20px",
                                        cursor: "pointer",
                                        fontWeight: 600,
                                        fontSize: "12px",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        boxShadow: "0 4px 12px rgba(16, 185, 129, 0.2)",
                                    }}
                                >
                                    <Check size={14} /> Approve
                                </button>
                                <button
                                    onClick={rejectChanges}
                                    style={{
                                        background: "white",
                                        color: "#ef4444",
                                        border: "1px solid #ef4444",
                                        padding: "8px 14px",
                                        borderRadius: "20px",
                                        cursor: "pointer",
                                        fontWeight: 600,
                                        fontSize: "12px",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "4px",
                                    }}
                                >
                                    <X size={14} /> Reject
                                </button>
                                <button
                                    onClick={() => setShowComparisonModal(true)}
                                    style={{
                                        background: "linear-gradient(135deg,#3b82f6,#6366f1)",
                                        color: "white",
                                        border: "none",
                                        padding: "8px 14px",
                                        borderRadius: "20px",
                                        cursor: "pointer",
                                        fontWeight: 600,
                                        fontSize: "12px",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        boxShadow: "0 4px 12px rgba(99, 102, 241, 0.2)",
                                    }}
                                >
                                    🔍 Compare
                                </button>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    <div style={{ padding: "8px 16px", background: "#f8fafc", display: "flex", flexWrap: "wrap", gap: "8px", borderTop: "1px solid #f1f5f9" }}>
                        <button 
                            onClick={() => handleSendPrompt("Find Cheapest Flight")}
                            style={{ fontSize: "12px", padding: "6px 12px", borderRadius: "12px", background: "white", border: "1px solid #cbd5e1", color: "#475569", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                        >
                            ✈️ Find Cheapest Flight
                        </button>
                        <button 
                            onClick={() => handleSendPrompt("Luxury Upgrade")}
                            style={{ fontSize: "12px", padding: "6px 12px", borderRadius: "12px", background: "white", border: "1px solid #cbd5e1", color: "#475569", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                        >
                            ✨ Luxury Upgrade
                        </button>
                        <button 
                            onClick={() => handleSendPrompt("Optimize Budget")}
                            style={{ fontSize: "12px", padding: "6px 12px", borderRadius: "12px", background: "white", border: "1px solid #cbd5e1", color: "#475569", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                        >
                            💰 Optimize Budget
                        </button>
                        <button 
                            onClick={() => handleSendPrompt("Weekend Trip")}
                            style={{ fontSize: "12px", padding: "6px 12px", borderRadius: "12px", background: "white", border: "1px solid #cbd5e1", color: "#475569", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                        >
                            🎒 Weekend Trip
                        </button>
                        <button 
                            onClick={() => handleSendPrompt("Family Trip")}
                            style={{ fontSize: "12px", padding: "6px 12px", borderRadius: "12px", background: "white", border: "1px solid #cbd5e1", color: "#475569", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                        >
                            👨‍👩‍👧‍👦 Family Trip
                        </button>
                        <button 
                            onClick={() => handleQuickAction("/api/copilot/undo", "Undo last change")}
                            style={{ fontSize: "12px", padding: "6px 12px", borderRadius: "12px", background: "white", border: "1px solid #cbd5e1", color: "#475569", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                        >
                            ↩️ Undo
                        </button>
                    </div>

                    <form
                        onSubmit={handleSubmit}
                        style={{
                            padding: "16px",
                            borderTop: "1px solid #e5e7eb",
                            background: "white",
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                gap: "10px",
                            }}
                        >
                            <textarea
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                rows={2}
                                placeholder="Ask your AI copilot..."
                                style={{
                                    flex: 1,
                                    border: "1px solid #d1d5db",
                                    borderRadius: "16px",
                                    padding: "12px",
                                    resize: "none",
                                }}
                            />

                            <button
                                type="submit"
                                disabled={loading}
                                style={{
                                    background:
                                        "linear-gradient(135deg,#2563eb,#7c3aed)",
                                    color: "white",
                                    border: "none",
                                    borderRadius: "16px",
                                    padding: "14px 18px",
                                    cursor: "pointer",
                                }}
                            >
                                Send
                            </button>
                        </div>
                    </form>
                </>
            {renderComparisonModal()}
        </div>,
        document.body
    );
}
