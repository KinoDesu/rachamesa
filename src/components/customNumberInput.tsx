import { useBaseStyle } from "@/contexts/StyleContext";
import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { SquareButton } from "./squareButton";

export type NumberInputProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
};

export function CustomNumberInput({
  label,
  value,
  onChange,
  min = 0,
  max = 99,
}: NumberInputProps) {

  const baseStyle = useBaseStyle();

  // Texto livre enquanto digita (permite apagar tudo e digitar "1" antes de "15").
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  function decrease() {
    if (value > min) {
      onChange(value - 1);
    }
  }

  function increase() {
    if (value < max) {
      onChange(value + 1);
    }
  }

  function handleChange(input: string) {
    const digits = input.replace(/\D/g, "");
    setText(digits);

    if (digits === "") {
      return;
    }

    const number = Math.min(Number(digits), max);

    // Só informa o valor quando ele é válido; o resto é ajustado ao sair do campo.
    if (number >= min) {
      onChange(number);
    }
  }

  function handleBlur() {
    const number = text === "" ? min : Math.min(Math.max(Number(text), min), max);

    setText(String(number));
    onChange(number);
  }

  return (
    <View style={baseStyle.style.numberInputContainer}>
      <Text style={baseStyle.style.numberInputLabel}>
        {label}
      </Text>

      <View style={baseStyle.style.numberInputControls}>
        <SquareButton
          title="-"
          icon="remove"
          iconSize={24}
          onPress={decrease}
        />

        <TextInput
          value={text}
          onChangeText={handleChange}
          onBlur={handleBlur}
          keyboardType="number-pad"
          style={baseStyle.style.numberInput}
          maxLength={String(max).length}
        />

        <SquareButton
          title="+"
          icon="add"
          iconSize={24}
          onPress={increase}
        />
      </View>
    </View>
  );
}
