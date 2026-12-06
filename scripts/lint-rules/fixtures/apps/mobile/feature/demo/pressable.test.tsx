declare function Pressable(_: object): null;

// Un test monte ce qu'il veut : la règle tient le code de l'app, pas ses doubles.
export const double = <Pressable onPress={() => undefined} />;
