import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CityPickerField } from "@/components/community/CityPickerField";
import { promptLogin } from "@/components/community/ContactButtons";
import { ChoiceChips } from "@/components/community/FormField";
import { useAuth } from "@/hooks/useAuth";
import {
  useDatingConversations,
  useDatingMessages,
  useDatingPosts,
  useMyDatingKyc,
  useMyDatingProfile,
  useMyKey,
} from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import {
  apiErrorMessage,
  communityService,
  datingService,
} from "@/services/communityService";
import type {
  CityRef,
  DatingDocumentType,
  DatingGender,
  DatingLookingFor,
  DatingPost,
} from "@/types/community";

const DOC_OPTIONS: { value: DatingDocumentType; label: string }[] = [
  { value: "NATIONAL_ID", label: "National ID (Ghana Card)" },
  { value: "DRIVERS_LICENSE", label: "Driver's Licence" },
  { value: "PASSPORT", label: "Passport" },
];

type SubTab = "browse" | "new-post" | "inbox" | "profile";

export function DatingHubSection() {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const myKey = useMyKey();

  const kycQuery = useMyDatingKyc(isAuthenticated);
  const profileQuery = useMyDatingProfile(isAuthenticated);

  const [subTab, setSubTab] = useState<SubTab>("browse");

  // Filters
  const [filterGender, setFilterGender] = useState<DatingGender | "ALL">("ALL");
  const [filterLookingFor, setFilterLookingFor] = useState<
    DatingLookingFor | "ALL"
  >("ALL");
  const [filterCity, setFilterCity] = useState<CityRef | null>(null);

  // KYC 3-step wizard state
  const [kycStep, setKycStep] = useState<1 | 2 | 3>(1);
  const [docType, setDocType] = useState<DatingDocumentType>("NATIONAL_ID");
  const [docNumber, setDocNumber] = useState("");
  const [consent, setConsent] = useState(false);
  const [documentKey, setDocumentKey] = useState("");
  const [faceKeys, setFaceKeys] = useState<[string, string, string]>([
    "",
    "",
    "",
  ]);
  const [kycBusy, setKycBusy] = useState(false);

  // Profile setup state
  const [nickname, setNickname] = useState("");
  const [birthYear, setBirthYear] = useState("1996");
  const [gender, setGender] = useState<DatingGender>("MAN");
  const [lookingFor, setLookingFor] = useState<DatingLookingFor>("WOMAN");
  const [about, setAbout] = useState("");
  const [profileCity, setProfileCity] = useState<CityRef | null>(null);
  const [photoAssetId, setPhotoAssetId] = useState<string | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);

  // New introduction post state
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postBusy, setPostBusy] = useState(false);

  // Encrypted Inbox state
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [draftMsg, setDraftMsg] = useState("");
  const [chatBusy, setChatBusy] = useState(false);

  const kycRecord = kycQuery.data ?? null;
  const kycStatus = kycRecord?.status ?? "NOT_STARTED";
  const myProfile = profileQuery.data ?? null;
  const isVerifiedAndActive =
    isAuthenticated &&
    kycStatus === "APPROVED" &&
    (myProfile?.status === "ACTIVE" || myProfile?.status === "HIDDEN");

  const postsQuery = useDatingPosts(
    {
      gender: filterGender === "ALL" ? undefined : filterGender,
      lookingFor: filterLookingFor === "ALL" ? undefined : filterLookingFor,
      city: filterCity?.id,
    },
    isVerifiedAndActive && subTab === "browse"
  );

  const conversationsQuery = useDatingConversations(
    isVerifiedAndActive && subTab === "inbox"
  );
  const messagesQuery = useDatingMessages(
    activeConvId,
    isVerifiedAndActive && subTab === "inbox"
  );

  const pickAndUploadKycPhoto = async (onKey: (key: string) => void) => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (res.canceled || !res.assets[0]) return;
    setKycBusy(true);
    try {
      const asset = res.assets[0];
      const { key } = await datingService.uploadKycImage({
        uri: asset.uri,
        mimeType: asset.mimeType,
        fileName: asset.fileName,
      });
      onKey(key);
    } catch (err) {
      Alert.alert(
        "Upload failed",
        apiErrorMessage(err, "Could not upload verification photo")
      );
    } finally {
      setKycBusy(false);
    }
  };

  const handleSubmitKyc = async () => {
    setKycBusy(true);
    try {
      await datingService.submitKyc({
        consent,
        documentType: docType,
        documentNumber: docNumber.trim(),
        documentKey,
        faceKeys,
      });
      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-kyc"],
      });
      Alert.alert(
        "Submitted",
        "Your ID and 3 face verification photos are now in the review queue."
      );
    } catch (err) {
      Alert.alert(
        "Could not submit KYC",
        apiErrorMessage(err, "Please check your details and try again.")
      );
    } finally {
      setKycBusy(false);
    }
  };

  const handleSaveProfile = async () => {
    setProfileBusy(true);
    try {
      const payload = {
        nickname: nickname.trim() || myProfile?.nickname || "",
        birthYear: Number(birthYear || myProfile?.birthYear || 1996),
        gender,
        lookingFor,
        about: about.trim() || null,
        cityId: profileCity?.id ?? null,
        ...(photoAssetId ? { photoAssetId } : {}),
      };
      if (myProfile) {
        await datingService.updateProfile(payload);
      } else {
        await datingService.createProfile(payload);
      }
      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-profile"],
      });
      Alert.alert("Saved", "Your pseudonymous dating profile has been saved.");
    } catch (err) {
      Alert.alert(
        "Could not save profile",
        apiErrorMessage(err, "Please check your nickname and try again.")
      );
    } finally {
      setProfileBusy(false);
    }
  };

  const handleCreatePost = async () => {
    setPostBusy(true);
    try {
      await datingService.createPost({
        title: postTitle.trim(),
        body: postBody.trim(),
      });
      setPostTitle("");
      setPostBody("");
      await queryClient.invalidateQueries({
        queryKey: ["community", "dating", "posts"],
      });
      setSubTab("browse");
    } catch (err) {
      Alert.alert(
        "Could not publish",
        apiErrorMessage(err, "Please check your introduction and try again.")
      );
    } finally {
      setPostBusy(false);
    }
  };

  const handleStartChat = async (post: DatingPost) => {
    try {
      const conv = await datingService.startConversation(post.id);
      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-conversations"],
      });
      setActiveConvId(conv.id);
      setSubTab("inbox");
    } catch (err) {
      Alert.alert(
        "Could not start chat",
        apiErrorMessage(err, "Please try again.")
      );
    }
  };

  const handleSelectConversation = async (convId: string) => {
    setActiveConvId(convId);
    try {
      await datingService.markRead(convId);
      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-conversations"],
      });
    } catch {
      // Non-fatal
    }
  };

  const handleSendMessage = async () => {
    if (!activeConvId || !draftMsg.trim()) return;
    setChatBusy(true);
    try {
      await datingService.sendMessage(activeConvId, {
        type: "TEXT",
        text: draftMsg.trim(),
      });
      setDraftMsg("");
      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-messages", activeConvId],
      });
      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-conversations"],
      });
    } catch (err) {
      Alert.alert(
        "Could not send",
        apiErrorMessage(err, "Please try again.")
      );
    } finally {
      setChatBusy(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.backgroundPrimary, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.badge, { color: colors.primary }]}>
          ID-VERIFIED &amp; PRIVATE
        </Text>
        <Text style={[styles.title, { color: colors.text }]}>
          Love &amp; Dating on Willfinditt
        </Text>
        <Text style={[styles.body, { color: colors.textGray }]}>
          Every member verifies their identity with a government ID and three
          live face checks before joining. Your real name, phone number, and
          marketplace ads are never shown on your dating profile.
        </Text>
        <Pressable
          onPress={promptLogin}
          style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={styles.primaryBtnText}>Sign in to continue</Text>
        </Pressable>
      </View>
    );
  }

  if (!isVerifiedAndActive) {
    return (
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 24 }}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundPrimary, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.badge, { color: colors.primary }]}>
            KYC STATUS: {kycStatus.replace(/_/g, " ")}
          </Text>
          <Text style={[styles.title, { color: colors.text }]}>
            Complete your private Dating verification
          </Text>
          <Text style={[styles.body, { color: colors.textGray }]}>
            Your ID and 3 face verification photos are kept in a private vault,
            never shown to other users, and automatically deleted 30 days after
            review.
          </Text>

          {kycRecord?.infoRequestMessage || kycRecord?.decisionReason ? (
            <Text style={{ color: colors.error, marginTop: 8, fontSize: 13 }}>
              Note from reviewer:{" "}
              {kycRecord.infoRequestMessage || kycRecord.decisionReason}
            </Text>
          ) : null}

          {kycStatus === "PENDING" ? (
            <Text
              style={{
                color: colors.text,
                marginTop: 12,
                fontWeight: "600",
                fontSize: 13,
              }}
            >
              Your KYC photos have been submitted and are waiting for moderator
              review. Set up your dating nickname below so your profile activates
              automatically on approval.
            </Text>
          ) : kycStatus !== "APPROVED" ? (
            <View style={{ marginTop: 14, gap: 12 }}>
              <ChoiceChips
                options={[
                  { value: "1", label: "1. ID & Consent" },
                  { value: "2", label: "2. ID Photo" },
                  { value: "3", label: "3. Three Face Checks" },
                ]}
                value={String(kycStep)}
                onChange={(v) => setKycStep(Number(v) as 1 | 2 | 3)}
              />

              {kycStep === 1 ? (
                <View style={{ gap: 10 }}>
                  <ChoiceChips
                    options={DOC_OPTIONS}
                    value={docType}
                    onChange={setDocType}
                  />
                  <TextInput
                    value={docNumber}
                    onChangeText={setDocNumber}
                    placeholder="Document number (e.g. GHA-123456789-0)"
                    placeholderTextColor={colors.textGray}
                    style={[
                      styles.input,
                      { color: colors.text, borderColor: colors.border },
                    ]}
                  />
                  <Pressable
                    onPress={() => setConsent((v) => !v)}
                    style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                  >
                    <Text
                      style={{
                        color: consent ? colors.primary : colors.textGray,
                        fontWeight: "700",
                      }}
                    >
                      {consent ? "[✓]" : "[ ]"} I consent to ID &amp; 3-photo
                      face verification (deleted 30 days after review)
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={docNumber.trim().length < 5 || !consent}
                    onPress={() => setKycStep(2)}
                    style={[
                      styles.primaryBtn,
                      {
                        backgroundColor: colors.primary,
                        opacity: docNumber.trim().length < 5 || !consent ? 0.5 : 1,
                      },
                    ]}
                  >
                    <Text style={styles.primaryBtnText}>
                      Next: Upload ID Photo
                    </Text>
                  </Pressable>
                </View>
              ) : kycStep === 2 ? (
                <View style={{ gap: 10 }}>
                  <Pressable
                    onPress={() => pickAndUploadKycPhoto(setDocumentKey)}
                    style={[
                      styles.secondaryBtn,
                      { borderColor: colors.border },
                    ]}
                  >
                    <Text style={{ color: colors.text, fontWeight: "700" }}>
                      {documentKey
                        ? "✓ ID Document Photo Uploaded"
                        : "Select ID Document Photo (Required)"}
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={!documentKey || kycBusy}
                    onPress={() => setKycStep(3)}
                    style={[
                      styles.primaryBtn,
                      {
                        backgroundColor: colors.primary,
                        opacity: !documentKey || kycBusy ? 0.5 : 1,
                      },
                    ]}
                  >
                    <Text style={styles.primaryBtnText}>
                      Next: Three Face Photos
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {[
                    "1. Straight-on face photo",
                    "2. Slight head turn (left/right)",
                    "3. Clear selfie in good light",
                  ].map((label, idx) => (
                    <Pressable
                      key={label}
                      onPress={() =>
                        pickAndUploadKycPhoto((key) =>
                          setFaceKeys((prev) => {
                            const next: [string, string, string] = [
                              ...prev,
                            ] as [string, string, string];
                            next[idx] = key;
                            return next;
                          })
                        )
                      }
                      style={[
                        styles.secondaryBtn,
                        { borderColor: colors.border },
                      ]}
                    >
                      <Text style={{ color: colors.text, fontWeight: "700" }}>
                        {faceKeys[idx] ? `✓ ${label} Uploaded` : `Pick ${label}`}
                      </Text>
                    </Pressable>
                  ))}
                  <Pressable
                    disabled={
                      kycBusy ||
                      !documentKey ||
                      !faceKeys[0] ||
                      !faceKeys[1] ||
                      !faceKeys[2]
                    }
                    onPress={handleSubmitKyc}
                    style={[
                      styles.primaryBtn,
                      {
                        backgroundColor: colors.primary,
                        opacity:
                          kycBusy ||
                          !documentKey ||
                          !faceKeys[0] ||
                          !faceKeys[1] ||
                          !faceKeys[2]
                            ? 0.5
                            : 1,
                      },
                    ]}
                  >
                    <Text style={styles.primaryBtnText}>
                      {kycBusy ? "Submitting…" : "Submit KYC Verification"}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : null}
        </View>

        {/* Pseudonymous Profile Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundPrimary, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            Your Pseudonymous Dating Profile
          </Text>
          <Text style={[styles.body, { color: colors.textGray }]}>
            Choose a nickname distinct from your real name.
          </Text>

          <View style={{ marginTop: 12, gap: 10 }}>
            <TextInput
              value={nickname || myProfile?.nickname || ""}
              onChangeText={setNickname}
              placeholder="Dating nickname (e.g. SunnyAma)"
              placeholderTextColor={colors.textGray}
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border },
              ]}
            />
            <TextInput
              value={birthYear || String(myProfile?.birthYear ?? "1996")}
              onChangeText={setBirthYear}
              keyboardType="number-pad"
              placeholder="Birth year (18+, never shown publicly)"
              placeholderTextColor={colors.textGray}
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border },
              ]}
            />
            <ChoiceChips
              options={[
                { value: "MAN" as const, label: "I am a Man" },
                { value: "WOMAN" as const, label: "I am a Woman" },
              ]}
              value={gender}
              onChange={setGender}
            />
            <ChoiceChips
              options={[
                { value: "WOMAN" as const, label: "Looking for a woman" },
                { value: "MAN" as const, label: "Looking for a man" },
                { value: "ANYONE" as const, label: "Anyone" },
              ]}
              value={lookingFor}
              onChange={setLookingFor}
            />
            <CityPickerField
              value={profileCity}
              onChange={setProfileCity}
              label="City (optional)"
            />
            <TextInput
              value={about || myProfile?.about || ""}
              onChangeText={setAbout}
              multiline
              placeholder="Short intro about your interests and values…"
              placeholderTextColor={colors.textGray}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: colors.border,
                  minHeight: 72,
                },
              ]}
            />
            <Pressable
              onPress={async () => {
                const res = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ImagePicker.MediaTypeOptions.Images,
                  quality: 0.85,
                });
                if (res.canceled || !res.assets[0]) return;
                try {
                  const uploaded = await communityService.uploadImage({
                    uri: res.assets[0].uri,
                    mimeType: res.assets[0].mimeType,
                    fileName: res.assets[0].fileName,
                  });
                  setPhotoAssetId(uploaded.assetId);
                } catch (err) {
                  Alert.alert(
                    "Upload failed",
                    apiErrorMessage(err, "Could not upload profile photo")
                  );
                }
              }}
              style={[styles.secondaryBtn, { borderColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontWeight: "700" }}>
                {photoAssetId || myProfile?.photoUrl
                  ? "✓ Public Dating Photo Attached"
                  : "Pick Public Dating Photo"}
              </Text>
            </Pressable>
            <Pressable
              disabled={profileBusy}
              onPress={handleSaveProfile}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.primaryBtnText}>
                {profileBusy ? "Saving…" : "Save Dating Profile"}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    );
  }

  const posts = postsQuery.data?.pages.flatMap((p) => p.items) ?? [];
  const conversations = conversationsQuery.data ?? [];
  const messages = [
    ...(messagesQuery.data?.pages.flatMap((p) => p.items) ?? []),
  ].reverse();

  return (
    <View style={{ gap: 12 }}>
      <ChoiceChips
        options={[
          { value: "browse" as const, label: "Browse" },
          { value: "new-post" as const, label: "Post Intro" },
          { value: "inbox" as const, label: "Encrypted Inbox" },
          { value: "profile" as const, label: `My Profile (${myProfile.nickname})` },
        ]}
        value={subTab}
        onChange={setSubTab}
      />

      {subTab === "browse" ? (
        <View style={{ gap: 10 }}>
          <ChoiceChips
            options={[
              { value: "ALL" as const, label: "All" },
              { value: "WOMAN" as const, label: "Women" },
              { value: "MAN" as const, label: "Men" },
            ]}
            value={filterGender}
            onChange={setFilterGender}
          />
          <ChoiceChips
            options={[
              { value: "ALL" as const, label: "Looking for: Any" },
              { value: "WOMAN" as const, label: "Seeking a woman" },
              { value: "MAN" as const, label: "Seeking a man" },
              { value: "ANYONE" as const, label: "Open to anyone" },
            ]}
            value={filterLookingFor}
            onChange={setFilterLookingFor}
          />
          <CityPickerField
            value={filterCity}
            onChange={setFilterCity}
            label="Filter by city"
          />

          {postsQuery.isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
          ) : !posts.length ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundPrimary, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.title, { color: colors.text }]}>
                No dating introductions yet
              </Text>
              <Text style={[styles.body, { color: colors.textGray }]}>
                Be the first to share an introduction.
              </Text>
            </View>
          ) : (
            posts.map((post) => (
              <View
                key={post.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.backgroundPrimary, borderColor: colors.border },
                ]}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  {post.profile.photoUrl ? (
                    <Image
                      source={{ uri: post.profile.photoUrl }}
                      style={{ width: 48, height: 48, borderRadius: 24 }}
                      contentFit="cover"
                    />
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "800", color: colors.text }}>
                      {post.profile.nickname}, {post.profile.age}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textGray }}>
                      {post.profile.gender === "WOMAN" ? "Woman" : "Man"}
                      {post.city ? ` · ${post.city.name}` : ""}
                    </Text>
                  </View>
                </View>
                <Text
                  style={{
                    fontWeight: "700",
                    color: colors.text,
                    marginTop: 10,
                    fontSize: 15,
                  }}
                >
                  {post.title}
                </Text>
                <Text
                  style={{
                    color: colors.textGray,
                    marginTop: 4,
                    lineHeight: 20,
                  }}
                >
                  {post.body}
                </Text>
                <Pressable
                  onPress={() => handleStartChat(post)}
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: colors.primary, marginTop: 12 },
                  ]}
                >
                  <Text style={styles.primaryBtnText}>Message Privately</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>
      ) : subTab === "new-post" ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundPrimary, borderColor: colors.border, gap: 10 },
          ]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            Post a Dating Introduction
          </Text>
          <TextInput
            value={postTitle}
            onChangeText={setPostTitle}
            placeholder="Headline (3–120 chars)"
            placeholderTextColor={colors.textGray}
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border },
            ]}
          />
          <TextInput
            value={postBody}
            onChangeText={setPostBody}
            multiline
            placeholder="Introduce yourself and who you would like to meet (10+ chars)…"
            placeholderTextColor={colors.textGray}
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border, minHeight: 100 },
            ]}
          />
          <Pressable
            disabled={postBusy}
            onPress={handleCreatePost}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.primaryBtnText}>
              {postBusy ? "Publishing…" : "Publish Introduction"}
            </Text>
          </Pressable>
        </View>
      ) : subTab === "inbox" ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundPrimary, borderColor: colors.border, gap: 10 },
          ]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            Encrypted Dating Inbox
          </Text>
          <Text style={{ fontSize: 12, color: colors.textGray }}>
            Separate from marketplace messages. Protected with AES-256-GCM
            per-conversation keys.
          </Text>

          {!activeConvId ? (
            conversations.length === 0 ? (
              <Text style={{ color: colors.textGray, marginTop: 8 }}>
                No conversations yet.
              </Text>
            ) : (
              conversations.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => handleSelectConversation(c.id)}
                  style={[
                    styles.secondaryBtn,
                    {
                      borderColor: colors.border,
                      flexDirection: "row",
                      justifyContent: "space-between",
                    },
                  ]}
                >
                  <Text style={{ color: colors.text, fontWeight: "700" }}>
                    {c.peerProfile?.nickname ?? "Dating member"}
                  </Text>
                  {c.unreadCount > 0 ? (
                    <Text style={{ color: colors.primary, fontWeight: "800" }}>
                      {c.unreadCount} new
                    </Text>
                  ) : null}
                </Pressable>
              ))
            )
          ) : (
            <View style={{ gap: 10 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <Pressable onPress={() => setActiveConvId(null)}>
                  <Text style={{ color: colors.primary, fontWeight: "700" }}>
                    ← All conversations
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    datingService
                      .sharePhone(activeConvId)
                      .then(() =>
                        queryClient.invalidateQueries({
                          queryKey: [...myKey, "dating-messages", activeConvId],
                        })
                      )
                      .catch((err) =>
                        Alert.alert(
                          "Could not share phone",
                          apiErrorMessage(err, "Add a phone to your account first.")
                        )
                      )
                  }
                >
                  <Text style={{ color: colors.primary, fontWeight: "700" }}>
                    Share my number
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    Alert.alert(
                      "Delete & shred key?",
                      "Destroys the conversation encryption key immediately.",
                      [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Delete",
                          style: "destructive",
                          onPress: async () => {
                            await datingService.deleteConversation(activeConvId);
                            setActiveConvId(null);
                            await queryClient.invalidateQueries({
                              queryKey: [...myKey, "dating-conversations"],
                            });
                          },
                        },
                      ]
                    )
                  }
                >
                  <Text style={{ color: colors.error, fontWeight: "700" }}>
                    Delete &amp; shred key
                  </Text>
                </Pressable>
              </View>

              {messages.map((m) => (
                <View
                  key={m.id}
                  style={{
                    alignSelf: m.isMine ? "flex-end" : "flex-start",
                    backgroundColor: m.isMine
                      ? colors.primary
                      : colors.backgroundGray,
                    padding: 10,
                    borderRadius: 12,
                    maxWidth: "82%",
                  }}
                >
                  <Text
                    style={{
                      color: m.isMine ? "#fff" : colors.text,
                    }}
                  >
                    {m.type === "PHONE_SHARE"
                      ? `Shared phone: ${m.text}`
                      : m.text}
                  </Text>
                  {!m.isMine ? (
                    <Pressable
                      onPress={() =>
                        datingService
                          .reportMessage(
                            activeConvId,
                            m.id,
                            "Reported from mobile dating inbox"
                          )
                          .then(() => {
                            queryClient.invalidateQueries({
                              queryKey: [
                                ...myKey,
                                "dating-messages",
                                activeConvId,
                              ],
                            });
                            Alert.alert(
                              "Reported",
                              "Sent to safety moderators."
                            );
                          })
                      }
                    >
                      <Text
                        style={{
                          fontSize: 10,
                          color: colors.error,
                          marginTop: 4,
                        }}
                      >
                        Report
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}

              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  value={draftMsg}
                  onChangeText={setDraftMsg}
                  placeholder="Encrypted message…"
                  placeholderTextColor={colors.textGray}
                  style={[
                    styles.input,
                    { flex: 1, color: colors.text, borderColor: colors.border },
                  ]}
                />
                <Pressable
                  disabled={chatBusy || !draftMsg.trim()}
                  onPress={handleSendMessage}
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: colors.primary, marginTop: 0 },
                  ]}
                >
                  <Text style={styles.primaryBtnText}>Send</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      ) : (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundPrimary, borderColor: colors.border, gap: 10 },
          ]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            {myProfile.nickname}, {myProfile.age}
          </Text>
          <Text style={{ color: colors.textGray }}>
            {myProfile.about || "No about text set."}
          </Text>
          <Pressable
            onPress={() =>
              Alert.alert(
                "Delete Dating Profile?",
                "Removes your dating profile, posts, and shreds all dating chat keys.",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                      await datingService.deleteProfile();
                      await queryClient.invalidateQueries({
                        queryKey: [...myKey, "dating-profile"],
                      });
                    },
                  },
                ]
              )
            }
            style={[styles.secondaryBtn, { borderColor: colors.error }]}
          >
            <Text style={{ color: colors.error, fontWeight: "700" }}>
              Delete Dating Profile &amp; Shred Chat Keys
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  badge: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 4,
  },
  body: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  primaryBtn: {
    marginTop: 12,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 14,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
});
