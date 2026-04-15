"use client";
import React, { useState, useRef, useEffect } from "react";
import { BiSearch } from "react-icons/bi";
import { FaCamera } from "react-icons/fa";
import { IoIosSend } from "react-icons/io";
import { SlOptionsVertical } from "react-icons/sl";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import {
  fetchConversations,
  fetchConversationMessages,
  sendMessage,
  markMessagesAsRead,
  selectConversations,
  selectCurrentConversation,
  selectMessages,
  selectMessagesLoading,
  setCurrentConversation,
  addMessageToConversation,
} from "@/redux/slices/messagesSlice";
import api from "@/redux/api/axiosConfig";
import { formatDistanceToNow } from "date-fns";
import { de } from "date-fns/locale";

interface Message {
  id?: string;
  conversation_id?: string;
  sender_id?: string;
  receiver_id?: string;
  content: string;
  message_type?: string;
  is_read?: boolean;
  created_at?: string;
  sender?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
    role?: string;
  };
  receiver?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
    role?: string;
  };
}

interface Conversation {
  id: string;
  customer_id: string;
  advisor_id: string;
  participants?: Array<{
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
  }>;
  last_message?: Message;
  unread_count?: number;
  created_at?: string;
  updated_at?: string;
  customer?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
  advisor?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
}

const ChatInterfacePage = () => {
  const dispatch = useDispatch<AppDispatch>();
  const conversations = useSelector(selectConversations);
  const currentConversation = useSelector(selectCurrentConversation);
  const messages = useSelector(selectMessages);
  const isLoading = useSelector(selectMessagesLoading);
  const { user } = useSelector((state: RootState) => state.auth);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [handledTransferRequestIds, setHandledTransferRequestIds] = useState<string[]>([]);
  const [transferActionLoading, setTransferActionLoading] = useState<"accept" | "reject" | null>(null);

  // Fetch conversations on mount and when messages change
  useEffect(() => {
    if (user) {
      dispatch(fetchConversations())
        .unwrap()
        .then((data) => {
          console.log("Successfully fetched conversations:", data);
        })
        .catch((err) => {
          console.error("Failed to fetch conversations:", err);
          setError("Failed to load conversations");
        });
    }
  }, [dispatch, user]);

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load messages when conversation is selected
  useEffect(() => {
    if (currentConversation?.id) {
      console.log("Loading messages for conversation:", currentConversation.id);
      dispatch(fetchConversationMessages(currentConversation.id))
        .unwrap()
        .then((data) => {
          console.log("Successfully fetched messages:", data);
        })
        .catch((err) => {
          console.error("Failed to fetch messages:", err);
          setError("Failed to load messages");
        });
      
      // Mark messages as read
      dispatch(markMessagesAsRead(currentConversation.id));
    }
  }, [currentConversation?.id, dispatch]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSelectConversation = (conversation: Conversation) => {
    setError(null);
    console.log("Selected conversation:", conversation);
    dispatch(setCurrentConversation(conversation));
    // Reset any handled transfer request state when switching conversations
    setHandledTransferRequestIds([]);
  };

  // IMPROVED: Helper function to get the other participant in conversation
  const getOtherParticipant = (conversation: Conversation) => {
    if (!user) {
      console.log("No user found");
      return null;
    }

    console.log("Getting participant for conversation:", conversation);

    // Method 1: Use participants array if available and valid
    if (conversation.participants && conversation.participants.length > 0) {
      const otherParticipant = conversation.participants.find((p: any) => p.id !== user.id);
      if (otherParticipant && otherParticipant.id) {
        console.log("Found participant via participants array:", otherParticipant);
        return otherParticipant;
      }
    }

    // Method 2: Use customer/advisor objects
    if (conversation.customer && conversation.advisor) {
      const otherParticipant = conversation.customer_id === user.id 
        ? conversation.advisor 
        : conversation.customer;
      if (otherParticipant && otherParticipant.id) {
        console.log("Found participant via customer/advisor:", otherParticipant);
        return otherParticipant;
      }
    }

    // Method 3: Try to get participant info from messages
    if (messages.length > 0) {
      const lastMessage = messages[messages.length - 1];
      const messageParticipant = lastMessage.sender_id === user.id 
        ? lastMessage.receiver 
        : lastMessage.sender;
      if (messageParticipant && messageParticipant.id) {
        console.log("Found participant via messages:", messageParticipant);
        return messageParticipant;
      }
    }

    console.log("No participant found for conversation:", conversation);
    return null;
  };

  // Helper function to get receiver ID
  const getReceiverId = (conversation: Conversation) => {
    if (!conversation || !user) return null;
    return conversation.customer_id === user.id 
      ? conversation.advisor_id 
      : conversation.customer_id;
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newMessage.trim() === "" || !currentConversation) return;

    try {
      const receiverId = getReceiverId(currentConversation as unknown as Conversation);
      
      if (!receiverId) {
        setError("Cannot determine receiver");
        return;
      }

      console.log("Sending message from:", user?.id, "to:", receiverId);
      await dispatch(
        sendMessage({
          receiver_id: receiverId,
          content: newMessage,
          message_type: "text",
        })
      ).unwrap();

      setNewMessage("");
      setSelectedFile(null);
      setError(null);

      // Refresh conversations to update last message
      setTimeout(() => {
        dispatch(fetchConversations());
      }, 500); // Small delay to ensure message is saved

    } catch (error) {
      console.error("Failed to send message:", error);
      setError("Failed to send message");
    }
  };

  const formatMessageTime = (dateString?: string) => {
    if (!dateString) return "";
    try {
      return formatDistanceToNow(new Date(dateString), {
        addSuffix: true,
        locale: de,
      });
    } catch {
      return "";
    }
  };

  const isAdvisorUser = user?.role && user.role.toLowerCase().includes("financial-advisor");

  const latestTransferRequest = React.useMemo(() => {
    if (!user) return null;
    const transferMessages = messages.filter(
      (m) => m.message_type === "transfer_request" && m.sender_id !== user.id
    );
    if (!transferMessages.length) return null;
    return transferMessages[transferMessages.length - 1];
  }, [messages, user]);

  const shouldShowTransferBanner =
    !!latestTransferRequest &&
    isAdvisorUser &&
    !!latestTransferRequest.id &&
    !handledTransferRequestIds.includes(latestTransferRequest.id);

  const handleTransferDecision = async (
    messageId: string,
    decision: "accept" | "reject"
  ) => {
    if (!messageId) return;
    const confirmText =
      decision === "accept"
        ? "Möchten Sie diese Anfrage wirklich annehmen?"
        : "Möchten Sie diese Anfrage wirklich ablehnen?";
    if (!window.confirm(confirmText)) return;

    try {
      setTransferActionLoading(decision);
      await api.post(`/messages/transfer-requests/${messageId}/${decision}`);
      setHandledTransferRequestIds((prev) => [...prev, messageId]);

      // Refresh conversations & messages so unread-counts and history update
      dispatch(fetchConversations());
      if (currentConversation?.id) {
        dispatch(fetchConversationMessages(currentConversation.id));
      }
      setError(null);
    } catch (err) {
      console.error("Failed to process transfer request", err);
      setError("Failed to process transfer request");
    } finally {
      setTransferActionLoading(null);
    }
  };

  // Filter conversations based on search
  const filteredConversations = conversations.filter((conv) => {
    if (searchQuery.trim() === "") {
      return true; // Show all conversations when no search query
    }

    const participant = getOtherParticipant(conv as unknown as Conversation);
    if (!participant) return false;

    const fullName = `${participant.first_name || ''} ${participant.last_name || ''}`.toLowerCase().trim();
    const matchesSearch = fullName.includes(searchQuery.toLowerCase());
    
    return matchesSearch;
  });

  const currentParticipant = currentConversation
    ? getOtherParticipant(currentConversation as unknown as Conversation)
    : null;

  // Clear error after 5 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  return (
    <div className="px-[20px]">
      {/* Error Display */}
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      <div className="px-4 py-2 bg-[#212529] text-white rounded-t-xl my-8">
        <h2 className="text-md font-roboto">Meine Nachrichten</h2>
      </div>

      <div className="flex h-screen sm:flex-col xsm:flex-col xsm:gap-6 gap-2 bg-[#DFDFDF] px-2 py-5">
        {/* Conversations List */}
        <div className="w-72 sm:h-full sm:w-full xsm:h-full xsm:w-full bg-white rounded-xl border-gray-200 relative">
          <div>
            <div className="p-6 bg-base rounded-t-xl">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Suchen..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded-lg focus:outline-none"
                />
                <button className="absolute right-2 bg-transparent border-none -top-1 text-gray-400">
                  <BiSearch size={24} fill="#000" />
                </button>
              </div>
            </div>

            {/* Conversations */}
            <div className="overflow-y-auto max-h-[calc(100vh-250px)]">
              {isLoading ? (
                <div className="p-4 text-center text-gray-500">
                  Chats werden geladen...
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-4 text-center text-gray-500">
                  {searchQuery
                    ? "Keine Chats gefunden"
                    : "Noch keine Chats vorhanden"}
                </div>
              ) : (
                filteredConversations.map((conversation) => {
                  const participant = getOtherParticipant(conversation as unknown as Conversation);
                  
                  if (!participant) {
                    console.log("Skipping conversation - no participant:", conversation.id);
                    return null;
                  }

                  const isSelected = currentConversation?.id === conversation.id;
                  const unreadCount = conversation.unread_count || 0;
                  const displayName = `${participant.first_name} ${participant.last_name}`;

                  const hasPendingTransfer =
                    isAdvisorUser &&
                    conversation.last_message?.message_type === "transfer_request" &&
                    conversation.last_message.receiver_id === user?.id &&
                    conversation.last_message.is_read === false &&
                    conversation.advisor_id === user?.id;

                  return (
                    <div
                      key={conversation.id}
                      onClick={() => handleSelectConversation(conversation as unknown as Conversation)}
                      className={`p-4 shadow-md border-gray-20 cursor-pointer hover:bg-gray-50 ${
                        isSelected ? "bg-blue-50" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center flex-1">
                          <div className="w-12 h-12 rounded-full bg-blue-500 flex items-center justify-center text-white overflow-hidden">
                            {participant.avatar_url ? (
                              <img
                                src={participant.avatar_url}
                                alt={displayName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-lg font-bold">
                                {participant.first_name?.[0]}{participant.last_name?.[0]}
                              </span>
                            )}
                          </div>
                          <div className="ml-3 flex-1">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <h3 className="text-[16px] font-roboto text-black font-semibold">
                                  {displayName}
                                </h3>
                                {hasPendingTransfer && (
                                  <span className="text-[10px] font-semibold text-yellow-900 bg-yellow-200 rounded-full px-2 py-0.5">
                                    Anfrage
                                  </span>
                                )}
                              </div>
                              {unreadCount > 0 && (
                                <span className="bg-red-500 text-white text-xs rounded-full px-2 py-1 ml-2">
                                  {unreadCount}
                                </span>
                              )}
                            </div>
                            {conversation.last_message && (
                              <p className="text-[13px] font-roboto pt-1 text-gray-600 truncate">
                                {conversation.last_message.content}
                              </p>
                            )}
                            <p className="text-[11px] font-roboto text-gray-400">
                              {conversation.last_message?.created_at && 
                                formatMessageTime(conversation.last_message.created_at)
                              }
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="absolute bottom-0 w-full p-4">
              <button className="bg-base w-full text-[16px] font-roboto text-center py-2">
                Support
              </button>
            </div>
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex xsm:w-full flex-col rounded-xl">
          {currentConversation && currentParticipant ? (
            <>
              {/* Chat Header */}
              <div className="px-4 pt-4 pb-[18px] bg-base text-white rounded-t-xl border-gray-200 flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-12 h-12 rounded-full bg-blue-500 flex items-center justify-center text-white overflow-hidden">
                    {currentParticipant.avatar_url ? (
                      <img
                        src={currentParticipant.avatar_url}
                        alt={`${currentParticipant.first_name} ${currentParticipant.last_name}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-lg font-bold">
                        {currentParticipant.first_name?.[0]}
                        {currentParticipant.last_name?.[0]}
                      </span>
                    )}
                  </div>
                  <div className="ml-3">
                    <h3 className="font-roboto text-[20px]">
                      {currentParticipant.first_name} {currentParticipant.last_name}
                    </h3>
                    <p className="text-[13px] font-roboto">
                      {messages.length} Nachrichten
                    </p>
                  </div>
                </div>
                <button className="bg-transparent border-none text-white">
                  <SlOptionsVertical size={24} />
                </button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 bg-white">
                {shouldShowTransferBanner && latestTransferRequest && (
                  <div className="mb-4 rounded-xl border border-yellow-400 bg-yellow-50 p-4">
                    <h3 className="font-roboto font-semibold text-sm mb-2">
                      neue Anfrage von{" "}
                      {`${latestTransferRequest.sender?.first_name || ""} ${
                        latestTransferRequest.sender?.last_name || ""
                      }`.trim() || "Kunde"}
                    </h3>
                    <div className="bg-white rounded-lg border border-yellow-200 p-3 text-xs text-gray-800 space-y-1">
                      <p>
                        Du hast eine neue Kundenanfrage von einem{" "}
                        {latestTransferRequest.sender?.role === "ceo"
                          ? "CEO"
                          : "Benutzer"}
                        .
                      </p>
                      <p>
                        <span className="font-semibold">Name:</span>{" "}
                        {`${latestTransferRequest.sender?.first_name || ""} ${
                          latestTransferRequest.sender?.last_name || ""
                        }`.trim() || "Unbekannt"}
                      </p>
                      <p className="font-semibold mt-1">Persönliche Nachricht:</p>
                      <p className="whitespace-pre-line text-gray-700">
                        {latestTransferRequest.content}
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            latestTransferRequest.id &&
                            handleTransferDecision(
                              latestTransferRequest.id,
                              "accept"
                            )
                          }
                          disabled={transferActionLoading === "accept"}
                          className="inline-flex items-center gap-1 rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-green-700 disabled:opacity-60"
                        >
                          <span>✔</span>
                          <span>
                            {transferActionLoading === "accept"
                              ? "Anfrage wird angenommen..."
                              : "Anfrage annehmen"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            latestTransferRequest.id &&
                            handleTransferDecision(
                              latestTransferRequest.id,
                              "reject"
                            )
                          }
                          disabled={transferActionLoading === "reject"}
                          className="inline-flex items-center gap-1 rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-60"
                        >
                          <span>✖</span>
                          <span>
                            {transferActionLoading === "reject"
                              ? "Anfrage wird abgelehnt..."
                              : "Anfrage ablehnen"}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {isLoading ? (
                  <div className="text-center text-gray-500">
                    Nachrichten werden geladen...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center text-gray-500">
                    Noch keine Nachrichten. Starte die Unterhaltung!
                  </div>
                ) : (
                  messages.map((message) => {
                    const isOwnMessage = message.sender_id === user?.id;
                    const sender = isOwnMessage ? user : message.sender;

                    return (
                      <div
                        key={message.id}
                        className={`flex mb-4 ${
                          isOwnMessage ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isOwnMessage && (
                          <div className="w-10 h-10 mr-3 rounded-full bg-blue-500 flex items-center justify-center text-white overflow-hidden">
                            {sender?.avatar_url ? (
                              <img
                                src={sender.avatar_url}
                                alt={`${sender?.first_name} ${sender?.last_name}`}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-sm font-bold">
                                {sender?.first_name?.[0]}
                                {sender?.last_name?.[0]}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="max-w-xs">
                          <div
                            className={`p-3 rounded-lg ${
                              isOwnMessage
                                ? "bg-base text-white rounded-[24px]"
                                : "bg-[#1477BC] text-white rounded-[24px]"
                            }`}
                          >
                            <p>{message.content}</p>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">
                            {formatMessageTime(message.created_at)}
                            {!message.is_read && isOwnMessage && (
                              <span className="ml-2 text-blue-500">• Gesendet</span>
                            )}
                            {message.is_read && isOwnMessage && (
                              <span className="ml-2 text-green-500">• Gelesen</span>
                            )}
                          </p>
                        </div>
                        {isOwnMessage && (
                          <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-gray-700 ml-2">
                            {user?.avatar_url ? (
                              <img
                                src={user.avatar_url}
                                alt="You"
                                className="w-full h-full object-cover rounded-full"
                              />
                            ) : (
                              <span className="text-sm">
                                {user?.first_name?.[0]}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Actions */}
              <div className="p-2 bg-white border-t border-gray-200 flex justify-start space-x-2">
                <button className="px-3 py-2 text-[15px] bg-[#5549D2] text-white rounded-[20px]">
                  Mein Kalender
                </button>
                <button className="px-3 py-2 text-[15px] bg-[#5549D2] text-white rounded-[20px]">
                  Profil vervollständigen
                </button>
              </div>

              {/* Message Input */}
              <div className="px-4 py-2 bg-[#F7F7F7]">
                <form onSubmit={handleSendMessage} className="flex items-center">
                  <button
                    type="button"
                    className="py-2 px-2 bg-base rounded-l-xl rounded-r-none border-none"
                  >
                    <input
                      type="file"
                      id="file-upload"
                      className="hidden"
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        if (e.target.files && e.target.files[0]) {
                          const file: File = e.target.files[0];
                          setSelectedFile(file);
                          setNewMessage(
                            (prev) =>
                              prev + (prev ? " " : "") + `[File: ${file.name}]`
                          );
                          e.target.value = "";
                        }
                      }}
                      multiple={false}
                    />
                    <label
                      htmlFor="file-upload"
                      className="text-[#CCCCCC] py-2 cursor-pointer"
                    >
                      <FaCamera size={28} />
                    </label>
                  </button>
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Gebe eine Nachricht ein..."
                    className="flex-1 px-4 py-[18px] outline-none bg-[#DDDCDC]"
                    disabled={!currentConversation}
                  />
                  <button
                    type="submit"
                    disabled={!newMessage.trim() || !currentConversation}
                    className="px-2 py-[15px] bg-base rounded-l-none text-[#CCCCCC] rounded-r-xl disabled:opacity-50"
                  >
                    <IoIosSend size={30} />
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-white rounded-xl">
              <div className="text-center text-gray-500">
                <p className="text-xl mb-2">Chat auswählen</p>
                <p className="text-sm">
                  Wähle eine Unterhaltung aus der Liste, um eine Konversation zu starten.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatInterfacePage;