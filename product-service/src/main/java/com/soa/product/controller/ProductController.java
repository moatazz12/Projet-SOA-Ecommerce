package com.soa.product.controller;

import com.soa.product.dto.ProductRequestDTO;
import com.soa.product.dto.ProductResponseDTO;
import com.soa.product.service.ProductService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/products")
@Tag(
    name = "Produits",
    description = "API RESTful pour la gestion du catalogue de produits et inventaire multi-vendeurs"
)
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    @Operation(
        summary = "Lister tous les produits",
        description = "Récupère l'intégralité du catalogue des produits avec mise en cache Redis distribuée"
    )
    @ApiResponses({
        @ApiResponse(
            responseCode = "200",
            description = "Catalogue récupéré avec succès",
            content = @Content(
                mediaType = "application/json",
                array = @ArraySchema(schema = @Schema(implementation = ProductResponseDTO.class))
            )
        )
    })
    public ResponseEntity<List<ProductResponseDTO>> getAllProducts() {
        return ResponseEntity.ok(productService.getAllProducts());
    }

    @GetMapping("/{id}")
    @Operation(
        summary = "Obtenir un produit par son identifiant",
        description = "Retourne un produit spécifique à partir de son identifiant numérique avec mise en cache Redis"
    )
    @ApiResponses({
        @ApiResponse(
            responseCode = "200",
            description = "Produit trouvé avec succès",
            content = @Content(
                mediaType = "application/json",
                schema = @Schema(implementation = ProductResponseDTO.class)
            )
        ),
        @ApiResponse(
            responseCode = "404",
            description = "Produit non trouvé pour l'identifiant fourni",
            content = @Content(mediaType = "application/json")
        )
    })
    public ResponseEntity<ProductResponseDTO> getProductById(
            @Parameter(description = "Identifiant numérique du produit", example = "1", required = true)
            @PathVariable Long id) {
        return ResponseEntity.ok(productService.getProductById(id));
    }

    @GetMapping("/category/{category}")
    @Operation(
        summary = "Filtrer les produits par catégorie",
        description = "Retourne la liste des produits appartenant à une catégorie spécifique"
    )
    @ApiResponses({
        @ApiResponse(
            responseCode = "200",
            description = "Produits de la catégorie récupérés avec succès",
            content = @Content(
                mediaType = "application/json",
                array = @ArraySchema(schema = @Schema(implementation = ProductResponseDTO.class))
            )
        )
    })
    public ResponseEntity<List<ProductResponseDTO>> getProductsByCategory(
            @Parameter(description = "Nom de la catégorie (ex: High-Tech)", example = "High-Tech", required = true)
            @PathVariable String category) {
        return ResponseEntity.ok(productService.getProductsByCategory(category));
    }

    @PostMapping
    @Operation(
        summary = "Créer un nouveau produit",
        description = "Ajoute un nouveau produit au catalogue après validation stricte Jakarta des attributs (@NotBlank, @PositiveOrZero)"
    )
    @ApiResponses({
        @ApiResponse(
            responseCode = "201",
            description = "Produit créé avec succès",
            content = @Content(
                mediaType = "application/json",
                schema = @Schema(implementation = ProductResponseDTO.class)
            )
        ),
        @ApiResponse(
            responseCode = "400",
            description = "Données invalides : échec de validation Jakarta",
            content = @Content(mediaType = "application/json")
        )
    })
    public ResponseEntity<ProductResponseDTO> createProduct(
            @Valid @RequestBody ProductRequestDTO request) {
        ProductResponseDTO created = productService.createProduct(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    @Operation(
        summary = "Mettre à jour un produit existant",
        description = "Modifie les caractéristiques d'un produit existant et invalide le cache Redis associé"
    )
    @ApiResponses({
        @ApiResponse(
            responseCode = "200",
            description = "Produit mis à jour avec succès",
            content = @Content(
                mediaType = "application/json",
                schema = @Schema(implementation = ProductResponseDTO.class)
            )
        ),
        @ApiResponse(
            responseCode = "400",
            description = "Données de modification invalides",
            content = @Content(mediaType = "application/json")
        ),
        @ApiResponse(
            responseCode = "404",
            description = "Produit introuvable pour la mise à jour",
            content = @Content(mediaType = "application/json")
        )
    })
    public ResponseEntity<ProductResponseDTO> updateProduct(
            @Parameter(description = "Identifiant numérique du produit à mettre à jour", example = "1", required = true)
            @PathVariable Long id,
            @Valid @RequestBody ProductRequestDTO request) {
        return ResponseEntity.ok(productService.updateProduct(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(
        summary = "Supprimer un produit",
        description = "Supprime un produit du catalogue par son identifiant et invalide le cache Redis associé"
    )
    @ApiResponses({
        @ApiResponse(
            responseCode = "204",
            description = "Produit supprimé avec succès (aucun contenu renvoyé)"
        ),
        @ApiResponse(
            responseCode = "404",
            description = "Produit non trouvé pour la suppression",
            content = @Content(mediaType = "application/json")
        )
    })
    public ResponseEntity<Void> deleteProduct(
            @Parameter(description = "Identifiant numérique du produit à supprimer", example = "1", required = true)
            @PathVariable Long id) {
        productService.deleteProduct(id);
        return ResponseEntity.noContent().build();
    }
}
