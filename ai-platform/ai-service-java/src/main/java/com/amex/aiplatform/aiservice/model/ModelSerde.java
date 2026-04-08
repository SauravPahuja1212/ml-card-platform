package com.amex.aiplatform.aiservice.model;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.stereotype.Component;

@Component
public class ModelSerde {

    private final ObjectMapper objectMapper;

    public ModelSerde() {
        this.objectMapper = new ObjectMapper()
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    }

    public void writeActionModel(OneVsRestActionModel model, Path path) throws IOException {
        ModelFileArtifact artifact = new ModelFileArtifact();
        artifact.setType("ovr_action");
        artifact.setFeatureNames(model.getFeatureNames());
        artifact.setClasses(model.getClasses());
        artifact.setWeightsMatrix(model.getWeights());
        artifact.setBiases(model.getBiases());
        artifact.setMetadata(model.getMetadata());
        writeArtifact(artifact, path);
    }

    public void writeBinaryModel(BinaryLogisticModel model, Path path) throws IOException {
        ModelFileArtifact artifact = new ModelFileArtifact();
        artifact.setType("binary_logistic");
        artifact.setFeatureNames(model.getFeatureNames());
        artifact.setWeights(model.getWeights());
        artifact.setBias(model.getBias());
        artifact.setMetadata(model.getMetadata());
        writeArtifact(artifact, path);
    }

    public void writePolicyModel(LinearPolicyModel model, Path path) throws IOException {
        ModelFileArtifact artifact = new ModelFileArtifact();
        artifact.setType("linear_policy");
        artifact.setFeatureNames(model.getFeatureNames());
        artifact.setWeights(model.getWeights());
        artifact.setBias(model.getBias());
        artifact.setMetadata(model.getMetadata());
        writeArtifact(artifact, path);
    }

    public ModelFileArtifact readArtifact(Path path) throws IOException {
        return objectMapper.readValue(path.toFile(), ModelFileArtifact.class);
    }

    public ModelRegistryManifest readRegistryManifest(Path path) throws IOException {
        return objectMapper.readValue(path.toFile(), ModelRegistryManifest.class);
    }

    public void writeRegistryManifest(ModelRegistryManifest manifest, Path path) throws IOException {
        if (path.getParent() != null) {
            Files.createDirectories(path.getParent());
        }
        objectMapper.writerWithDefaultPrettyPrinter().writeValue(path.toFile(), manifest);
    }

    private void writeArtifact(ModelFileArtifact artifact, Path path) throws IOException {
        if (path.getParent() != null) {
            Files.createDirectories(path.getParent());
        }
        objectMapper.writerWithDefaultPrettyPrinter().writeValue(path.toFile(), artifact);
    }
}
