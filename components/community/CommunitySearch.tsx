import { MaterialIcons } from "@expo/vector-icons";
import { RefObject } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useTheme } from "@/hooks/useTheme";

export function CommunitySearch({
  value,
  onChange,
  placeholder = "Search community…",
  inputRef,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputRef?: RefObject<TextInput | null>;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.backgroundGray, borderColor: colors.backgroundGray },
      ]}
    >
      <MaterialIcons name="search" size={21} color={colors.textGray} />
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textLightGray}
        style={[styles.input, { color: colors.text }]}
        returnKeyType="search"
        autoCorrect={false}
      />
      {value ? (
        <Pressable onPress={() => onChange("")} hitSlop={8}>
          <MaterialIcons name="close" size={18} color={colors.textGray} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 14,
    height: 50,
  },
  input: { flex: 1, fontSize: 15, paddingVertical: 0 },
});
