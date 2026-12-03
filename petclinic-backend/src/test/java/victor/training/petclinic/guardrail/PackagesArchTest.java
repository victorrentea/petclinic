package victor.training.petclinic.guardrail;

import com.tngtech.archunit.core.importer.ImportOption.DoNotIncludeTests;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static com.tngtech.archunit.library.plantuml.rules.PlantUmlArchCondition.Configuration.consideringOnlyDependenciesInAnyPackage;
import static com.tngtech.archunit.library.plantuml.rules.PlantUmlArchCondition.adhereToPlantUmlDiagram;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static org.assertj.core.api.Assertions.assertThat;

@AnalyzeClasses(
        packages = "victor.training.petclinic",
        importOptions = DoNotIncludeTests.class)
class PackagesArchTest {

    private static final Path DIAGRAM = Paths.get("docs/packages.md");
    private static final Path SOURCE_ROOT = Paths.get("src/main/java/victor/training/petclinic");

    private static final Pattern MERMAID_BLOCK = Pattern.compile("```mermaid\\R(.*?)```", Pattern.DOTALL);
    private static final Pattern NODE = Pattern.compile("^\\s*(\\w+)\\[\"(\\.\\.[\\w.]+)\"]\\s*$", Pattern.MULTILINE);
    private static final Pattern EDGE = Pattern.compile("^\\s*(\\w+)\\s*(<?-->)\\s*(\\w+)\\s*$", Pattern.MULTILINE);

    // ArchUnit only reads PlantUML, so the Mermaid diagram is translated into a throwaway .puml.
    @ArchTest
    static final ArchRule adheresToDiagram = classes().should(adhereToPlantUmlDiagram(
            writeAsPlantUml(MermaidDiagram.parse(DIAGRAM)),
            consideringOnlyDependenciesInAnyPackage("..petclinic..")));

    @Test
    void diagramPackagesMatchCodePackages() throws IOException {
        Set<String> diagramPackages = MermaidDiagram.parse(DIAGRAM).packagePatterns().values().stream()
                .map(pattern -> pattern.substring(2))
                .collect(Collectors.toCollection(TreeSet::new));

        assertThat(diagramPackages)
                .as("packages.md boxes must match the actual subpackages of victor.training.petclinic exactly")
                .isEqualTo(listCodePackages());
    }

    record MermaidDiagram(Map<String, String> packagePatterns, Set<List<String>> dependencies) {
        static MermaidDiagram parse(Path file) {
            String markdown = readString(file);
            Matcher block = MERMAID_BLOCK.matcher(markdown);
            if (!block.find()) {
                throw new IllegalStateException("No ```mermaid block in " + file);
            }
            String mermaid = block.group(1);

            Map<String, String> patterns = new LinkedHashMap<>();
            Matcher node = NODE.matcher(mermaid);
            while (node.find()) {
                patterns.put(node.group(1), node.group(2));
            }

            Set<List<String>> dependencies = new LinkedHashSet<>();
            Matcher edge = EDGE.matcher(mermaid);
            while (edge.find()) {
                String from = requireNode(patterns, edge.group(1));
                String to = requireNode(patterns, edge.group(3));
                dependencies.add(List.of(from, to));
                if (edge.group(2).equals("<-->")) { // a cycle: both directions are allowed
                    dependencies.add(List.of(to, from));
                }
            }
            return new MermaidDiagram(patterns, dependencies);
        }

        private static String requireNode(Map<String, String> patterns, String id) {
            if (!patterns.containsKey(id)) {
                throw new IllegalStateException(
                        "Arrow uses '" + id + "', which is not declared as a box id[\"..package\"]");
            }
            return id;
        }
    }

    private static Path writeAsPlantUml(MermaidDiagram diagram) {
        StringBuilder puml = new StringBuilder("@startuml\n");
        diagram.packagePatterns()
                .forEach((id, pattern) -> puml.append("[").append(id).append("] <<").append(pattern).append(">>\n"));
        diagram.dependencies()
                .forEach(d -> puml.append("[").append(d.get(0)).append("] --> [").append(d.get(1)).append("]\n"));
        puml.append("@enduml\n");
        try {
            Path file = Paths.get("target/packages-from-mermaid.puml");
            Files.createDirectories(file.getParent());
            return Files.writeString(file, puml);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static String readString(Path file) {
        try {
            return Files.readString(file);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static Set<String> listCodePackages() throws IOException {
        try (Stream<Path> paths = Files.walk(SOURCE_ROOT)) {
            return paths.filter(Files::isDirectory)
                    .filter(dir -> !dir.equals(SOURCE_ROOT))
                    .filter(PackagesArchTest::containsJavaFile)
                    .map(dir -> SOURCE_ROOT.relativize(dir).toString().replace('/', '.'))
                    .collect(Collectors.toCollection(TreeSet::new));
        }
    }

    private static boolean containsJavaFile(Path dir) {
        try (Stream<Path> entries = Files.list(dir)) {
            return entries.anyMatch(p -> p.toString().endsWith(".java"));
        } catch (IOException e) {
            return false;
        }
    }
}
